"use server";

import { prisma } from "@/lib/prisma";
import { getLoggedCustomer } from "@/lib/customer-auth";
import { MercadoPagoConfig, Payment } from "mercadopago";
import { headers } from "next/headers";

interface PaymentPayload {
  isDirectPix?: boolean;
  formData?: Record<string, unknown>;
  additionalData?: unknown;
}

interface OrderCartInputItem {
  productId: string;
  quantity: number;
}

interface CheckoutOrderPayload {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: string;
  shippingZipCode?: string;
  shippingState?: string;
  shippingCity?: string;
  shippingNeighborhood?: string;
  shippingStreet?: string;
  shippingComplement?: string;
  shippingCost?: number | string;
  couponId?: string;
  cart?: OrderCartInputItem[];
}

export async function processPayment(
  storeSlug: string,
  paymentData: PaymentPayload,
  orderData: CheckoutOrderPayload | null
) {
  if (!orderData || !Array.isArray(orderData.cart)) {
    return { error: "Dados do pedido inválidos." };
  }

  const tenant = await prisma.tenant.findUnique({
    where: { slug: storeSlug },
    select: {
      id: true,
      name: true,
      settings: {
        select: { mpAccessToken: true },
      },
    },
  });

  if (!tenant || !tenant.settings?.mpAccessToken) {
    return { error: "Loja não configurada para pagamentos." };
  }

  // Segurança: somente clientes autenticados nesta loja podem finalizar compras
  const loggedCustomer = await getLoggedCustomer(tenant.id);
  if (!loggedCustomer) {
    return {
      error: "Você precisa entrar na sua conta para finalizar a compra.",
      code: "AUTH_REQUIRED" as const,
    };
  }

  const customerName = String(orderData.customerName || loggedCustomer.name).trim();
  const customerEmail = loggedCustomer.email;
  const customerPhone = String(orderData.customerPhone || loggedCustomer.phone || "").trim();

  const cartProductIds = Array.from(
    new Set(orderData.cart.map((item) => String(item.productId)))
  );

  const dbProducts = await prisma.product.findMany({
    where: {
      tenantId: tenant.id,
      active: true,
      id: { in: cartProductIds },
    },
    select: {
      id: true,
      name: true,
      price: true,
      stock: true,
    },
  });
  const productMap = new Map(dbProducts.map((p) => [p.id, p]));

  const client = new MercadoPagoConfig({ accessToken: tenant.settings.mpAccessToken });
  const payment = new Payment(client);

  try {
    // 1. Calcular o total do pedido localmente (segurança)
    const items = orderData.cart
      .map((item) => {
        const product = productMap.get(item.productId);
        if (!product || product.stock < item.quantity) return null;
        return {
          productId: product.id,
          productName: product.name,
          quantity: item.quantity,
          unitPrice: product.price,
          price: Number(product.price),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (!items.length) return { error: "Produtos indisponíveis." };

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shippingCost = orderData.shippingCost ? Number(orderData.shippingCost) : 0;

    let discountAmount = 0;
    let couponId: string | null = null;

    if (orderData.couponId) {
      const coupon = await prisma.coupon.findUnique({
        where: { id: orderData.couponId, tenantId: tenant.id },
      });
      if (coupon && coupon.active) {
        if (!coupon.expiresAt || new Date() <= coupon.expiresAt) {
          if (!coupon.maxUses || coupon.currentUses < coupon.maxUses) {
            if (!coupon.minOrderValue || total >= Number(coupon.minOrderValue)) {
              if (coupon.discountType === "PERCENTAGE") {
                discountAmount = (total * Number(coupon.discountValue)) / 100;
              } else {
                discountAmount = Number(coupon.discountValue);
              }
              couponId = coupon.id;
            }
          }
        }
      }
    }

    const finalTotal = Math.max(0, total + shippingCost - discountAmount);

    // 2. Processar Pagamento no MP
    const requestOptions = {
      idempotencyKey: Math.random().toString(36).substring(7),
    };

    const headersList = await headers();
    const host = headersList.get("host") || "localhost:3000";
    const protocol =
      headersList.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || `${protocol}://${host}`;

    const notificationUrl = !appUrl.includes("localhost")
      ? `${appUrl}/api/webhooks/store-payment`
      : undefined;

    const mpBody: Record<string, unknown> = paymentData.isDirectPix
      ? {
          transaction_amount: Number(finalTotal.toFixed(2)),
          description: `Pedido na loja ${tenant.name}`,
          payment_method_id: "pix",
          payer: {
            email: customerEmail,
            first_name: customerName.split(" ")[0],
            last_name: customerName.split(" ").slice(1).join(" ") || "Cliente",
          },
          ...(notificationUrl ? { notification_url: notificationUrl } : {}),
        }
      : {
          ...(paymentData.formData || {}),
          transaction_amount: Number(finalTotal.toFixed(2)),
          description: `Pedido na loja ${tenant.name}`,
          ...(notificationUrl ? { notification_url: notificationUrl } : {}),
        };

    const mpResponse = await payment.create({
      body: mpBody,
      requestOptions,
    });

    // 3. Criar Pedido no nosso Banco vinculado à conta do cliente
    const orderStatus = mpResponse.status === "approved" ? "PAID" : "PENDING";

    const order = await prisma.order.create({
      data: {
        tenantId: tenant.id,
        customerId: loggedCustomer.id,
        customerName,
        customerEmail,
        customerPhone: customerPhone || null,
        status: orderStatus,
        shippingAddress: orderData.shippingAddress || null,
        shippingZipCode: orderData.shippingZipCode || null,
        shippingCost,
        paymentMethod: paymentData.isDirectPix ? "PIX" : "CARD",
        total: finalTotal,
        couponId,
        discountAmount: discountAmount > 0 ? discountAmount : null,
        trackingCode: mpResponse.id?.toString(),
        items: {
          create: items.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
        },
      },
    });

    // Salva/atualiza os dados e endereço na conta do cliente para agilizar compras futuras
    const zipCodeClean = String(orderData.shippingZipCode || "").replace(/\D/g, "");
    const streetClean = String(orderData.shippingStreet || "").trim();
    const stateClean = String(orderData.shippingState || "").trim().toUpperCase().slice(0, 2);
    const cityClean = String(orderData.shippingCity || "").trim();
    const neighborhoodClean = String(orderData.shippingNeighborhood || "").trim();
    const complementClean = String(orderData.shippingComplement || "").trim();

    await prisma.customer.update({
      where: { id: loggedCustomer.id },
      data: {
        name: customerName || loggedCustomer.name,
        ...(customerPhone ? { phone: customerPhone } : {}),
        ...(zipCodeClean ? { zipCode: zipCodeClean } : {}),
        ...(stateClean ? { state: stateClean } : {}),
        ...(cityClean ? { city: cityClean } : {}),
        ...(neighborhoodClean ? { neighborhood: neighborhoodClean } : {}),
        ...(streetClean ? { street: streetClean } : {}),
        ...(orderData.shippingComplement !== undefined
          ? { complement: complementClean || null }
          : {}),
      },
    });

    if (couponId) {
      await prisma.coupon.update({
        where: { id: couponId },
        data: { currentUses: { increment: 1 } },
      });
    }

    // Subtrair estoque
    for (const item of items) {
      await prisma.product.update({
        where: { id: item.productId },
        data: { stock: { decrement: item.quantity } },
      });
    }

    return {
      success: true,
      orderId: order.id,
      mpStatus: mpResponse.status,
      ticketUrl: mpResponse.point_of_interaction?.transaction_data?.ticket_url,
      qrCodeBase64: mpResponse.point_of_interaction?.transaction_data?.qr_code_base64,
      qrCode: mpResponse.point_of_interaction?.transaction_data?.qr_code,
    };
  } catch (error: unknown) {
    console.error("Erro MP:", error);
    let errorMessage = "Erro ao processar o pagamento com o Mercado Pago.";
    if (error && typeof error === "object") {
      if ("message" in error && typeof error.message === "string") {
        errorMessage = error.message;
      }
      if ("cause" in error && Array.isArray(error.cause) && error.cause.length > 0) {
        const firstCause = error.cause[0] as { message?: string };
        if (firstCause?.message) {
          errorMessage = `Erro MP: ${firstCause.message}`;
        }
      }
    }
    return { error: errorMessage };
  }
}

interface CustomOrderAddressPayload {
  customerName?: string;
  customerPhone?: string;
  shippingZipCode?: string;
  shippingState?: string;
  shippingCity?: string;
  shippingNeighborhood?: string;
  shippingStreet?: string;
  shippingComplement?: string;
  shippingAddress?: string;
}

export async function payCustomOrder(
  storeSlug: string,
  requestId: string,
  paymentData: PaymentPayload,
  addressData: CustomOrderAddressPayload
) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug: storeSlug },
    select: {
      id: true,
      name: true,
      settings: {
        select: { mpAccessToken: true },
      },
    },
  });

  if (!tenant || !tenant.settings?.mpAccessToken) {
    return {
      error: "A loja ainda não configurou o Mercado Pago para pagamentos online.",
    };
  }

  const loggedCustomer = await getLoggedCustomer(tenant.id);
  if (!loggedCustomer) {
    return {
      error: "Você precisa estar logado para pagar sua encomenda.",
      code: "AUTH_REQUIRED" as const,
    };
  }

  const customOrder = await prisma.customOrderRequest.findFirst({
    where: {
      id: requestId,
      tenantId: tenant.id,
      OR: [{ customerId: loggedCustomer.id }, { customerEmail: loggedCustomer.email }],
    },
    include: {
      order: { select: { id: true, status: true } },
    },
  });

  if (!customOrder) {
    return { error: "Encomenda não encontrada para esta conta." };
  }

  if (customOrder.order?.status === "PAID" || customOrder.status === "PAID") {
    return {
      success: true,
      orderId: customOrder.orderId || customOrder.order?.id,
    };
  }

  const quotedPrice = customOrder.quotedPrice ? Number(customOrder.quotedPrice) : 0;
  const shippingCost = customOrder.shippingCost ? Number(customOrder.shippingCost) : 0;

  if (quotedPrice <= 0) {
    return { error: "Esta encomenda ainda aguarda o orçamento oficial da loja." };
  }

  const finalTotal = Math.max(0, quotedPrice + shippingCost);
  const customerName = String(addressData.customerName || loggedCustomer.name).trim();
  const customerEmail = loggedCustomer.email;
  const customerPhone = String(addressData.customerPhone || loggedCustomer.phone || "").trim();

  const client = new MercadoPagoConfig({ accessToken: tenant.settings.mpAccessToken });
  const payment = new Payment(client);

  try {
    const requestOptions = {
      idempotencyKey: `co-${customOrder.id}-${Date.now()}`,
    };

    const headersList = await headers();
    const host = headersList.get("host") || "localhost:3000";
    const protocol =
      headersList.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || `${protocol}://${host}`;
    const notificationUrl = !appUrl.includes("localhost")
      ? `${appUrl}/api/webhooks/store-payment`
      : undefined;

    const mpBody: Record<string, unknown> = paymentData.isDirectPix
      ? {
          transaction_amount: Number(finalTotal.toFixed(2)),
          description: `Encomenda #${customOrder.id.slice(-6).toUpperCase()} - ${tenant.name}`,
          payment_method_id: "pix",
          payer: {
            email: customerEmail,
            first_name: customerName.split(" ")[0],
            last_name: customerName.split(" ").slice(1).join(" ") || "Cliente",
          },
          ...(notificationUrl ? { notification_url: notificationUrl } : {}),
        }
      : {
          ...(paymentData.formData || {}),
          transaction_amount: Number(finalTotal.toFixed(2)),
          description: `Encomenda #${customOrder.id.slice(-6).toUpperCase()} - ${tenant.name}`,
          ...(notificationUrl ? { notification_url: notificationUrl } : {}),
        };

    const mpResponse = await payment.create({
      body: mpBody,
      requestOptions,
    });

    const isApproved = mpResponse.status === "approved";
    const orderStatus = isApproved ? "PAID" : "PENDING";
    const unitPrice = Number((quotedPrice / Math.max(1, customOrder.quantity)).toFixed(2));

    const order = await prisma.order.create({
      data: {
        tenantId: tenant.id,
        customerId: loggedCustomer.id,
        customerName,
        customerEmail,
        customerPhone: customerPhone || null,
        status: orderStatus,
        shippingAddress: addressData.shippingAddress || null,
        shippingZipCode: addressData.shippingZipCode || null,
        shippingCost,
        paymentMethod: paymentData.isDirectPix ? "PIX" : "CARD",
        total: finalTotal,
        notes: `Encomenda #${customOrder.id.slice(-6).toUpperCase()}${
          customOrder.notes ? ` — ${customOrder.notes}` : ""
        }`,
        trackingCode: mpResponse.id?.toString(),
        items: {
          create: [
            {
              productId: customOrder.productId || null,
              productName: `[Encomenda] ${customOrder.productName}`,
              quantity: customOrder.quantity,
              unitPrice,
            },
          ],
        },
      },
    });

    await prisma.customOrderRequest.update({
      where: { id: customOrder.id },
      data: {
        orderId: order.id,
        status: isApproved ? "PAID" : "QUOTED",
      },
    });

    // Salva endereço atualizado no perfil do cliente
    const zipCodeClean = String(addressData.shippingZipCode || "").replace(/\D/g, "");
    const streetClean = String(addressData.shippingStreet || "").trim();
    const stateClean = String(addressData.shippingState || "").trim().toUpperCase().slice(0, 2);
    const cityClean = String(addressData.shippingCity || "").trim();
    const neighborhoodClean = String(addressData.shippingNeighborhood || "").trim();
    const complementClean = String(addressData.shippingComplement || "").trim();

    await prisma.customer.update({
      where: { id: loggedCustomer.id },
      data: {
        name: customerName || loggedCustomer.name,
        ...(customerPhone ? { phone: customerPhone } : {}),
        ...(zipCodeClean ? { zipCode: zipCodeClean } : {}),
        ...(stateClean ? { state: stateClean } : {}),
        ...(cityClean ? { city: cityClean } : {}),
        ...(neighborhoodClean ? { neighborhood: neighborhoodClean } : {}),
        ...(streetClean ? { street: streetClean } : {}),
        ...(addressData.shippingComplement !== undefined
          ? { complement: complementClean || null }
          : {}),
      },
    });

    try {
      await prisma.platformNotification.create({
        data: {
          tenantId: tenant.id,
          link: "/dashboard/custom-orders",
          message: isApproved
            ? `💰 Encomenda #${customOrder.id.slice(-6).toUpperCase()} paga por ${customerName}! Pedido #${order.id.slice(-8)} criado no financeiro.`
            : `🧾 ${customerName} gerou pagamento PIX para a encomenda #${customOrder.id.slice(-6).toUpperCase()}.`,
        },
      });
    } catch {
      // silencioso
    }

    return {
      success: true,
      orderId: order.id,
      mpStatus: mpResponse.status,
    };
  } catch (error: unknown) {
    console.error("Erro MP Encomenda:", error);
    let errorMessage = "Erro ao processar o pagamento da encomenda.";
    if (error && typeof error === "object") {
      if ("message" in error && typeof error.message === "string") {
        errorMessage = error.message;
      }
      if ("cause" in error && Array.isArray(error.cause) && error.cause.length > 0) {
        const firstCause = error.cause[0] as { message?: string };
        if (firstCause?.message) {
          errorMessage = `Erro MP: ${firstCause.message}`;
        }
      }
    }
    return { error: errorMessage };
  }
}

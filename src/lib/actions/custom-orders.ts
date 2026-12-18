"use server";

import { revalidatePath, updateTag } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/tenant";
import { getLoggedCustomer } from "@/lib/customer-auth";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import { formatCurrency } from "@/lib/utils";

export type CustomOrderStatusType =
  | "NEW"
  | "QUOTED"
  | "PAID"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELED";

async function resolveAppUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }
  const h = await headers();
  const host = h.get("host") || "vepix.com.br";
  const proto = h.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function createCustomOrderRequest(
  storeSlug: string,
  payload: {
    productId?: string | null;
    categoryId?: string | null;
    productName: string;
    customerName: string;
    customerPhone: string;
    quantity: number;
    notes?: string;
  }
) {
  const productName = payload.productName.trim();
  const notes = payload.notes?.trim() || "";
  const quantity = Math.max(1, Number(payload.quantity) || 1);

  const tenant = await prisma.tenant.findUnique({
    where: { slug: storeSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      settings: {
        select: {
          enableCustomOrders: true,
          whatsappNumber: true,
          customOrderWhatsapp: true,
          contactPhone: true,
        },
      },
    },
  });

  if (!tenant) {
    return { error: "Loja não encontrada." };
  }

  if (!tenant.settings?.enableCustomOrders) {
    return { error: "Esta loja não está recebendo encomendas no momento." };
  }

  // Segurança: exige cliente autenticado para vincular à conta e permitir acompanhamento/pagamento seguro
  const loggedCustomer = await getLoggedCustomer(tenant.id);
  if (!loggedCustomer) {
    return {
      error: "Entre ou crie sua conta para solicitar uma encomenda e acompanhar seu pedido com segurança.",
      code: "AUTH_REQUIRED" as const,
    };
  }

  const customerName = payload.customerName.trim() || loggedCustomer.name;
  const customerPhone = payload.customerPhone.trim() || loggedCustomer.phone || "";

  if (!customerName || !customerPhone || !productName) {
    return { error: "Preencha seu WhatsApp e o item desejado." };
  }

  const targetPhone =
    tenant.settings?.customOrderWhatsapp?.trim() ||
    tenant.settings?.whatsappNumber?.trim() ||
    tenant.settings?.contactPhone?.trim() ||
    null;

  const created = await prisma.customOrderRequest.create({
    data: {
      tenantId: tenant.id,
      customerId: loggedCustomer.id,
      customerEmail: loggedCustomer.email,
      productId: payload.productId || null,
      categoryId: payload.categoryId || null,
      productName,
      customerName,
      customerPhone,
      quantity,
      notes: notes || null,
      whatsappTarget: targetPhone,
      status: "NEW",
    },
  });

  // Atualiza o WhatsApp salvo no perfil caso ainda não esteja preenchido
  if (!loggedCustomer.phone && customerPhone) {
    await prisma.customer.update({
      where: { id: loggedCustomer.id },
      data: { phone: customerPhone },
    });
  }

  // Notifica o lojista no painel
  try {
    await prisma.platformNotification.create({
      data: {
        tenantId: tenant.id,
        link: "/dashboard/custom-orders",
        message: `📦 Nova encomenda #${created.id.slice(-6).toUpperCase()} de ${customerName}: ${quantity}x ${productName}`,
      },
    });
  } catch {
    // Não bloqueia a encomenda se a notificação falhar
  }

  const messageLines = [
    `Olá, *${tenant.name}*! Acabei de registrar uma *ENCOMENDA* na loja:`,
    ``,
    `📦 *Item:* ${productName}`,
    `🔢 *Quantidade:* ${quantity}`,
    `👤 *Cliente:* ${customerName}`,
    `📱 *Meu WhatsApp:* ${customerPhone}`,
    ...(notes ? [`📝 *Detalhes / Personalização:* ${notes}`] : []),
    ``,
    `_Encomenda #${created.id.slice(-6).toUpperCase()} · Aguardo o orçamento oficial pela plataforma!_`,
  ];

  const whatsappUrl = buildWhatsappUrl(targetPhone, messageLines.join("\n"));

  revalidatePath("/dashboard/custom-orders");
  revalidatePath(`/${storeSlug}/conta`);

  return {
    success: true,
    requestId: created.id,
    whatsappUrl,
  };
}

export async function sendCustomOrderQuote(
  requestId: string,
  payload: {
    quotedPrice: number;
    shippingCost?: number;
    estimatedDelivery?: string;
    sellerNotes?: string;
  }
) {
  const { tenant } = await requireTenantAccess();

  const quotedPrice = Number(payload.quotedPrice);
  const shippingCost = Math.max(0, Number(payload.shippingCost) || 0);
  const estimatedDelivery = payload.estimatedDelivery?.trim() || null;
  const sellerNotes = payload.sellerNotes?.trim() || null;

  if (Number.isNaN(quotedPrice) || quotedPrice <= 0) {
    return { error: "Informe um valor válido maior que zero para o orçamento." };
  }

  const existing = await prisma.customOrderRequest.findFirst({
    where: { id: requestId, tenantId: tenant.id },
    select: {
      id: true,
      productName: true,
      quantity: true,
      customerName: true,
      customerPhone: true,
      status: true,
    },
  });

  if (!existing) {
    return { error: "Encomenda não encontrada." };
  }

  const nextStatus: CustomOrderStatusType =
    existing.status === "PAID" ||
    existing.status === "IN_PROGRESS" ||
    existing.status === "COMPLETED"
      ? (existing.status as CustomOrderStatusType)
      : "QUOTED";

  await prisma.customOrderRequest.update({
    where: { id: existing.id },
    data: {
      quotedPrice,
      shippingCost,
      estimatedDelivery,
      sellerNotes,
      status: nextStatus,
    },
  });

  const appUrl = await resolveAppUrl();
  const paymentLink = `${appUrl}/${tenant.slug}/encomenda/${existing.id}`;
  const total = quotedPrice + shippingCost;

  const msgLines = [
    `Olá, *${existing.customerName}*! 😊`,
    `Seu orçamento para a encomenda *${existing.quantity}x ${existing.productName}* na *${tenant.name}* já está pronto!`,
    ``,
    `💰 *Valor dos itens:* ${formatCurrency(quotedPrice)}`,
    ...(shippingCost > 0
      ? [`🚚 *Frete:* ${formatCurrency(shippingCost)}`]
      : [`🚚 *Frete:* Grátis / A combinar`]),
    `✅ *Total:* ${formatCurrency(total)}`,
    ...(estimatedDelivery ? [`📅 *Prazo estimado:* ${estimatedDelivery}`] : []),
    ...(sellerNotes ? [`📝 *Detalhes:* ${sellerNotes}`] : []),
    ``,
    `🔒 *Aprove e pague com segurança (PIX ou Cartão) no link oficial da loja:*`,
    paymentLink,
  ];

  const whatsappUrl = buildWhatsappUrl(existing.customerPhone, msgLines.join("\n"));

  revalidatePath("/dashboard/custom-orders");
  revalidatePath(`/${tenant.slug}/conta`);
  revalidatePath(`/${tenant.slug}/encomenda/${existing.id}`);

  return {
    success: true,
    total,
    paymentLink,
    whatsappUrl,
  };
}

export async function toggleCustomOrdersModule(enabled: boolean) {
  const { tenant } = await requireTenantAccess();

  await prisma.storeSettings.upsert({
    where: { tenantId: tenant.id },
    create: {
      tenantId: tenant.id,
      enableCustomOrders: enabled,
    },
    update: {
      enableCustomOrders: enabled,
    },
  });

  revalidatePath("/dashboard/custom-orders");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/categories");
  revalidatePath(`/${tenant.slug}`);
  revalidatePath(`/${tenant.slug}/encomendas`);
  revalidatePath(`/${tenant.slug}/conta`);
  updateTag(`store-${tenant.slug}`);

  return { success: true, enabled };
}

export async function updateCustomOrderStatus(
  requestId: string,
  status: CustomOrderStatusType
) {
  const { tenant } = await requireTenantAccess();

  await prisma.customOrderRequest.updateMany({
    where: { id: requestId, tenantId: tenant.id },
    data: { status },
  });

  revalidatePath("/dashboard/custom-orders");
  revalidatePath(`/${tenant.slug}/conta`);
  revalidatePath(`/${tenant.slug}/encomenda/${requestId}`);
  return { success: true };
}

export async function deleteCustomOrderRequest(requestId: string) {
  const { tenant } = await requireTenantAccess();

  await prisma.customOrderRequest.deleteMany({
    where: { id: requestId, tenantId: tenant.id },
  });

  revalidatePath("/dashboard/custom-orders");
  return { success: true };
}

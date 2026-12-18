"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { OrderStatus } from "@/generated/prisma/enums";
import { requireTenantAccess } from "@/lib/tenant";
import { getLoggedCustomer } from "@/lib/customer-auth";
import { slugify } from "@/lib/utils";
import { generateProductDescription } from "@/lib/ai";
import { convertBufferToWebpDataUri } from "@/lib/image-server";

export async function createCategory(formData: FormData): Promise<void> {
  const { tenant } = await requireTenantAccess();
  const name = String(formData.get("name") ?? "").trim();
  const isCustomOrder = formData.get("isCustomOrder") === "on";
  if (!name) return;

  const slug = slugify(name);
  await prisma.category.create({
    data: { tenantId: tenant.id, name, slug, isCustomOrder },
  });

  revalidatePath("/dashboard/categories");
  revalidatePath(`/${tenant.slug}`);
  revalidatePath(`/${tenant.slug}/encomendas`);
  revalidateTag(`store-${tenant.slug}`, "max");
}

export async function deleteCategory(id: string): Promise<void> {
  const { tenant } = await requireTenantAccess();
  await prisma.category.deleteMany({ where: { id, tenantId: tenant.id } });
  revalidatePath("/dashboard/categories");
  revalidatePath(`/${tenant.slug}`);
  revalidatePath(`/${tenant.slug}/encomendas`);
  revalidateTag(`store-${tenant.slug}`, "max");
}

export async function updateCategory(id: string, formData: FormData): Promise<void> {
  const { tenant } = await requireTenantAccess();
  const name = String(formData.get("name") ?? "").trim();
  const isCustomOrder = formData.get("isCustomOrder") === "on";
  if (!name) return;

  const slug = slugify(name);
  await prisma.category.updateMany({
    where: { id, tenantId: tenant.id },
    data: { name, slug, isCustomOrder },
  });

  revalidatePath("/dashboard/categories");
  revalidatePath(`/${tenant.slug}`);
  revalidatePath(`/${tenant.slug}/encomendas`);
  revalidateTag(`store-${tenant.slug}`, "max");
}

export async function createProduct(formData: FormData) {
  const { tenant } = await requireTenantAccess();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const price = parseFloat(String(formData.get("price") ?? "0"));
  const stock = parseInt(String(formData.get("stock") ?? "0"), 10);
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const imageUrls = formData.getAll("imageUrls").map(String).filter(Boolean);
  const featured = formData.get("featured") === "on";
  const isMegaOffer = formData.get("isMegaOffer") === "on";
  const freeShipping = formData.get("freeShipping") === "on";

  if (!name || !description || Number.isNaN(price)) return { error: "Campos obrigatórios ausentes." };

  const productCount = await prisma.product.count({ where: { tenantId: tenant.id } });
  const maxProducts = tenant.subscription?.plan.maxProducts ?? 50;

  if (productCount >= maxProducts) {
    const allPlans = await prisma.plan.findMany({ where: { active: true }, orderBy: { priceMonthly: "asc" } });
    const currentPlanIndex = allPlans.findIndex(p => p.id === tenant.subscription?.planId);
    
    if (currentPlanIndex === -1 || currentPlanIndex === allPlans.length - 1) {
       return { error: "MAX_PLATFORM_LIMIT_REACHED" };
    }
    const nextPlan = allPlans[currentPlanIndex + 1];
    return { error: "PLAN_LIMIT_REACHED", nextPlan };
  }

  await prisma.product.create({
    data: {
      tenantId: tenant.id,
      name,
      slug: `${slugify(name)}-${Date.now().toString(36)}`,
      description,
      price,
      stock,
      categoryId,
      imageUrls,
      featured,
      isMegaOffer,
      freeShipping,
      active: true,
    },
  });

  revalidatePath("/dashboard/products");
  revalidatePath(`/${tenant.slug}`);
  revalidateTag(`store-${tenant.slug}`, "max");
  
  return { success: true };
}

export async function updateProduct(formData: FormData) {
  const { tenant } = await requireTenantAccess();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const price = parseFloat(String(formData.get("price") ?? "0"));
  const stock = parseInt(String(formData.get("stock") ?? "0"), 10);
  const categoryId = String(formData.get("categoryId") ?? "") || null;
  const imageUrls = formData.getAll("imageUrls").map(String).filter(Boolean);
  const featured = formData.get("featured") === "on";
  const isMegaOffer = formData.get("isMegaOffer") === "on";
  const freeShipping = formData.get("freeShipping") === "on";

  if (!id || !name || !description || Number.isNaN(price)) return;

  // Verify ownership
  const existingProduct = await prisma.product.findUnique({
    where: { id }
  });
  
  if (!existingProduct || existingProduct.tenantId !== tenant.id) return;

  await prisma.product.update({
    where: { id },
    data: {
      name,
      description,
      price,
      stock,
      categoryId,
      imageUrls,
      featured,
      isMegaOffer,
      freeShipping,
    },
  });

  revalidatePath("/dashboard/products");
  revalidatePath(`/${tenant.slug}`);
  revalidateTag(`store-${tenant.slug}`, "max");
}

export async function deleteProduct(id: string): Promise<void> {
  const { tenant } = await requireTenantAccess();
  await prisma.product.deleteMany({ where: { id, tenantId: tenant.id } });
  revalidatePath("/dashboard/products");
  revalidatePath(`/${tenant.slug}`);
  revalidateTag(`store-${tenant.slug}`, "max");
}

export async function updateStoreSettings(formData: FormData): Promise<void> {
  const { tenant } = await requireTenantAccess();

  const logoFile = formData.get("logo") as File | null;
  let newLogoUrl: string | undefined;

  if (logoFile && logoFile.size > 0) {
    const bytes = await logoFile.arrayBuffer();
    const buffer = Buffer.from(bytes);
    newLogoUrl = await convertBufferToWebpDataUri(buffer, logoFile.type, {
      maxWidth: 512,
      maxHeight: 512,
      quality: 85,
    });
  }

  const heroBannerUrls = formData
    .getAll("heroBannerUrls")
    .map(String)
    .map((u) => u.trim())
    .filter(Boolean)
    .slice(0, 5);

  const banner1File = formData.get("banner1Image") as File | null;
  let newBanner1ImageUrl: string | undefined;
  if (banner1File && banner1File.size > 0) {
    const bytes = await banner1File.arrayBuffer();
    newBanner1ImageUrl = await convertBufferToWebpDataUri(
      Buffer.from(bytes),
      banner1File.type,
      { maxWidth: 1280, maxHeight: 720, quality: 82 }
    );
  }

  const banner2File = formData.get("banner2Image") as File | null;
  let newBanner2ImageUrl: string | undefined;
  if (banner2File && banner2File.size > 0) {
    const bytes = await banner2File.arrayBuffer();
    newBanner2ImageUrl = await convertBufferToWebpDataUri(
      Buffer.from(bytes),
      banner2File.type,
      { maxWidth: 1280, maxHeight: 720, quality: 82 }
    );
  }

  const settingsBaseData = {
    pixKey: String(formData.get("pixKey") ?? ""),
    mpAccessToken: String(formData.get("mpAccessToken") ?? ""),
    mpPublicKey: String(formData.get("mpPublicKey") ?? ""),
    contactEmail: String(formData.get("contactEmail") ?? ""),
    contactPhone: String(formData.get("contactPhone") ?? ""),
    enableCustomOrders: formData.get("enableCustomOrders") === "on",
    whatsappNumber: String(formData.get("whatsappNumber") ?? "").trim() || null,
    customOrderWhatsapp: String(formData.get("customOrderWhatsapp") ?? "").trim() || null,
    document: String(formData.get("document") ?? ""),
    address: String(formData.get("address") ?? ""),
    freeShippingMinAmount: formData.get("freeShippingMinAmount")
      ? parseFloat(String(formData.get("freeShippingMinAmount")))
      : null,
    heroBannerMode: String(formData.get("heroBannerMode") ?? "DEFAULT"),
    heroBannerUrls,
    heroBannerLink: String(formData.get("heroBannerLink") ?? "").trim() || null,
    banner1Tag: String(formData.get("banner1Tag") ?? "CUPONS"),
    banner1Title: String(formData.get("banner1Title") ?? "Frete Grátis"),
    banner1Subtitle: String(formData.get("banner1Subtitle") ?? "Confira condições"),
    banner1Color: String(formData.get("banner1Color") ?? "bg-gradient-to-br from-orange-500 to-red-500"),
    banner1Mode: String(formData.get("banner1Mode") ?? "DYNAMIC"),
    banner2Tag: String(formData.get("banner2Tag") ?? "NOVIDADE"),
    banner2Title: String(formData.get("banner2Title") ?? "Cashback"),
    banner2Subtitle: String(formData.get("banner2Subtitle") ?? "Em todas as compras"),
    banner2Color: String(formData.get("banner2Color") ?? "bg-slate-900"),
    banner2Mode: String(formData.get("banner2Mode") ?? "DYNAMIC"),
  };

  await prisma.tenant.update({
    where: { id: tenant.id },
    data: {
      name: String(formData.get("name") ?? tenant.name),
      ...(newLogoUrl !== undefined ? { logoUrl: newLogoUrl } : {}),
      description: String(formData.get("description") ?? ""),
      primaryColor: String(formData.get("primaryColor") ?? tenant.primaryColor),
      secondaryColor: String(formData.get("secondaryColor") ?? tenant.secondaryColor),
      settings: {
        upsert: {
          create: {
            ...settingsBaseData,
            ...(newBanner1ImageUrl !== undefined ? { banner1ImageUrl: newBanner1ImageUrl } : {}),
            ...(newBanner2ImageUrl !== undefined ? { banner2ImageUrl: newBanner2ImageUrl } : {}),
          },
          update: {
            ...settingsBaseData,
            ...(newBanner1ImageUrl !== undefined ? { banner1ImageUrl: newBanner1ImageUrl } : {}),
            ...(newBanner2ImageUrl !== undefined ? { banner2ImageUrl: newBanner2ImageUrl } : {}),
          },
        },
      },
    },
  });

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/custom-orders");
  revalidatePath("/dashboard/categories");
  revalidatePath("/dashboard");
  revalidatePath(`/${tenant.slug}`);
  revalidatePath(`/${tenant.slug}/encomendas`);
  revalidatePath(`/${tenant.slug}/conta`);
  updateTag(`store-${tenant.slug}`);
}

export async function aiGenerateDescription(formData: FormData) {
  const { tenant } = await requireTenantAccess();
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const price = parseFloat(String(formData.get("price") ?? "0"));

  if (!name) return { error: "Informe o nome do produto." };

  const description = await generateProductDescription({
    name,
    category,
    price: Number.isNaN(price) ? undefined : price,
    storeName: tenant.name,
  });

  return { description };
}

export async function createOrder(formData: FormData, tenantSlug: string) {
  const customerName = String(formData.get("customerName") ?? "").trim();
  const customerEmail = String(formData.get("customerEmail") ?? "").trim().toLowerCase();
  const customerPhone = String(formData.get("customerPhone") ?? "").trim();
  const paymentMethod = String(formData.get("paymentMethod") ?? "PIX") as "PIX" | "CARD" | "BOLETO";
  
  // Endereço
  const shippingZipCode = String(formData.get("shippingZipCode") ?? "").trim();
  const shippingState = String(formData.get("shippingState") ?? "").trim();
  const shippingCity = String(formData.get("shippingCity") ?? "").trim();
  const shippingNeighborhood = String(formData.get("shippingNeighborhood") ?? "").trim();
  const shippingAddressStreet = String(formData.get("shippingAddress") ?? "").trim();
  const shippingComplement = String(formData.get("shippingComplement") ?? "").trim();

  const shippingAddress = [
    shippingAddressStreet,
    shippingComplement,
    shippingNeighborhood,
    `${shippingCity} - ${shippingState}`
  ].filter(Boolean).join(", ");

  const shippingCostRaw = formData.get("shippingCost");
  const shippingCost = shippingCostRaw ? parseFloat(String(shippingCostRaw)) : 0;

  const cartJson = String(formData.get("cart") ?? "[]");

  if (!customerName || !customerEmail) {
    return { error: "Nome e e-mail são obrigatórios." };
  }
  
  if (!shippingZipCode || !shippingAddressStreet) {
    return { error: "Endereço de entrega é obrigatório." };
  }

  let cart: { productId: string; quantity: number }[];
  try {
    cart = JSON.parse(cartJson);
  } catch {
    return { error: "Carrinho inválido." };
  }

  if (!cart.length) return { error: "Carrinho vazio." };

  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true },
  });
  if (!tenant) return { error: "Loja não encontrada." };

  const loggedCustomer = await getLoggedCustomer(tenant.id);
  if (!loggedCustomer) {
    return { error: "Você precisa estar logado para finalizar a compra." };
  }

  const finalCustomerName = customerName || loggedCustomer.name;
  const finalCustomerEmail = loggedCustomer.email;
  const finalCustomerPhone = customerPhone || loggedCustomer.phone || "";

  const productIds = Array.from(new Set(cart.map((c) => c.productId)));
  const dbProducts = await prisma.product.findMany({
    where: { tenantId: tenant.id, active: true, id: { in: productIds } },
    select: { id: true, name: true, price: true, stock: true },
  });
  const productMap = new Map(dbProducts.map((p) => [p.id, p]));

  const items = cart
    .map((item) => {
      const product = productMap.get(item.productId);
      if (!product || product.stock < item.quantity) return null;
      return {
        productId: product.id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
      };
    })
    .filter(Boolean) as {
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: (typeof dbProducts)[number]["price"];
  }[];

  if (!items.length) return { error: "Produtos indisponíveis no carrinho." };

  const total = items.reduce(
    (sum, item) => sum + Number(item.unitPrice) * item.quantity,
    0,
  ) + shippingCost;

  const estimatedDeliveryDate = new Date();
  estimatedDeliveryDate.setDate(estimatedDeliveryDate.getDate() + 10); // 10 dias de previsão

  const order = await prisma.$transaction(async (tx) => {
    const zipCodeClean = shippingZipCode.replace(/\D/g, "");
    await tx.customer.update({
      where: { id: loggedCustomer.id },
      data: {
        name: finalCustomerName,
        ...(finalCustomerPhone ? { phone: finalCustomerPhone } : {}),
        ...(zipCodeClean ? { zipCode: zipCodeClean } : {}),
        ...(shippingState ? { state: shippingState.toUpperCase().slice(0, 2) } : {}),
        ...(shippingCity ? { city: shippingCity } : {}),
        ...(shippingNeighborhood ? { neighborhood: shippingNeighborhood } : {}),
        ...(shippingAddressStreet ? { street: shippingAddressStreet } : {}),
        complement: shippingComplement || null,
      },
    });

    const newOrder = await tx.order.create({
      data: {
        tenantId: tenant.id,
        customerId: loggedCustomer.id,
        customerName: finalCustomerName,
        customerEmail: finalCustomerEmail,
        customerPhone: finalCustomerPhone || null,
        paymentMethod,
        shippingAddress,
        shippingZipCode,
        shippingCost,
        estimatedDelivery: estimatedDeliveryDate,
        total,
        status: "PENDING",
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

    for (const item of items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { decrement: item.quantity } },
      });
    }

    return newOrder;
  });

  return { success: true, orderId: order.id };
}

export async function updateOrderShipping(formData: FormData) {
  const { tenant } = await requireTenantAccess();
  const orderId = String(formData.get("orderId") ?? "");
  const status = String(formData.get("status") ?? "PENDING") as OrderStatus;
  const trackingCode = String(formData.get("trackingCode") ?? "").trim();
  const estimatedDeliveryRaw = String(formData.get("estimatedDelivery") ?? "");
  
  if (!orderId) return { error: "ID do pedido obrigatório" };

  await prisma.order.update({
    where: { id: orderId, tenantId: tenant.id },
    data: {
      status,
      trackingCode: trackingCode || null,
      estimatedDelivery: estimatedDeliveryRaw ? new Date(estimatedDeliveryRaw) : null,
    },
  });

  revalidatePath("/dashboard/orders");
  revalidatePath(`/dashboard/orders/${orderId}`);
  return { success: true };
}

export async function upgradeSubscription(newPlanId: string) {
  const { tenant } = await requireTenantAccess();

  const plan = await prisma.plan.findUnique({ where: { id: newPlanId } });
  if (!plan) return { error: "Plano não encontrado." };

  await prisma.$transaction(async (tx) => {
    // Atualizar assinatura da loja
    await tx.subscription.update({
      where: { tenantId: tenant.id },
      data: { planId: plan.id },
    });

    // Criar notificação para os SuperAdmins
    await tx.platformNotification.create({
      data: {
        tenantId: tenant.id,
        link: "/dashboard/billing",
        message: `A loja **${tenant.name}** fez upgrade automático para o plano **${plan.name}** após atingir o limite de produtos.`,
      },
    });
  });

  revalidatePath("/dashboard/products");
  revalidatePath("/dashboard/subscription");
  revalidatePath("/admin");
  return { success: true };
}

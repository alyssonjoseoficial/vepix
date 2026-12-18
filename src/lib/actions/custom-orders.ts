"use server";

import { revalidatePath, updateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/tenant";
import { getLoggedCustomer } from "@/lib/customer-auth";
import { buildWhatsappUrl } from "@/lib/whatsapp";

export type CustomOrderStatusType = "NEW" | "IN_PROGRESS" | "COMPLETED" | "CANCELED";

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
  const customerName = payload.customerName.trim();
  const customerPhone = payload.customerPhone.trim();
  const productName = payload.productName.trim();
  const notes = payload.notes?.trim() || "";
  const quantity = Math.max(1, Number(payload.quantity) || 1);

  if (!customerName || !customerPhone || !productName) {
    return { error: "Preencha seu nome, WhatsApp e o item desejado." };
  }

  const tenant = await prisma.tenant.findUnique({
    where: { slug: storeSlug },
    select: {
      id: true,
      name: true,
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

  const loggedCustomer = await getLoggedCustomer(tenant.id);

  const targetPhone =
    tenant.settings?.customOrderWhatsapp?.trim() ||
    tenant.settings?.whatsappNumber?.trim() ||
    tenant.settings?.contactPhone?.trim() ||
    null;

  const created = await prisma.customOrderRequest.create({
    data: {
      tenantId: tenant.id,
      customerId: loggedCustomer?.id ?? null,
      customerEmail: loggedCustomer?.email ?? null,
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

  // Notifica o lojista no painel
  try {
    await prisma.platformNotification.create({
      data: {
        tenantId: tenant.id,
        message: `📦 Nova encomenda de ${customerName}: ${quantity}x ${productName}`,
      },
    });
  } catch {
    // Não bloqueia a encomenda se a notificação falhar
  }

  const messageLines = [
    `Olá, *${tenant.name}*! Gostaria de fazer uma *ENCOMENDA*:`,
    ``,
    `📦 *Item:* ${productName}`,
    `🔢 *Quantidade:* ${quantity}`,
    `👤 *Cliente:* ${customerName}`,
    `📱 *Meu WhatsApp:* ${customerPhone}`,
    ...(notes ? [`📝 *Detalhes / Personalização:* ${notes}`] : []),
    ``,
    `_Pedido de encomenda #${created.id.slice(-6).toUpperCase()} via VePix_`,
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

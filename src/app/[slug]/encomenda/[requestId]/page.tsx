import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { getLoggedCustomer } from "@/lib/customer-auth";
import { StoreHeader } from "@/components/store/header";
import { CartProvider } from "@/components/store/cart-context";
import { CustomOrderDetailClient } from "@/components/store/custom-order-detail-client";

export const dynamic = "force-dynamic";

export default async function StoreCustomOrderDetailPage({
  params,
}: {
  params: Promise<{ slug: string; requestId: string }>;
}) {
  const { slug, requestId } = await params;
  const tenant = await getStorefrontTenantMeta(slug);
  if (!tenant) notFound();

  const customer = await getLoggedCustomer(tenant.id);
  if (!customer) {
    redirect(`/${slug}/entrar?next=/${slug}/encomenda/${requestId}`);
  }

  const [customOrder, settings] = await Promise.all([
    prisma.customOrderRequest.findFirst({
      where: {
        id: requestId,
        tenantId: tenant.id,
        OR: [{ customerId: customer.id }, { customerEmail: customer.email }],
      },
      include: {
        order: {
          select: {
            id: true,
            status: true,
            total: true,
            paymentMethod: true,
            trackingCode: true,
          },
        },
      },
    }),
    prisma.storeSettings.findUnique({
      where: { tenantId: tenant.id },
      select: {
        mpPublicKey: true,
        pixKey: true,
      },
    }),
  ]);

  if (!customOrder) notFound();

  return (
    <CartProvider storeSlug={tenant.slug}>
      <div className="min-h-screen bg-slate-50 pb-16">
        <StoreHeader
          store={{
            name: tenant.name,
            slug: tenant.slug,
            primaryColor: tenant.primaryColor,
            logoUrl: tenant.logoUrl,
          }}
          hasCustomOrders={tenant.enableCustomOrders}
        />
        <CustomOrderDetailClient
          store={{
            slug: tenant.slug,
            name: tenant.name,
            primaryColor: tenant.primaryColor,
            mpPublicKey: settings?.mpPublicKey ?? null,
            customOrderWhatsapp: tenant.customOrderWhatsapp,
          }}
          customer={customer}
          customOrder={{
            id: customOrder.id,
            productName: customOrder.productName,
            quantity: customOrder.quantity,
            notes: customOrder.notes,
            status: customOrder.status,
            quotedPrice: customOrder.quotedPrice ? Number(customOrder.quotedPrice) : null,
            shippingCost: customOrder.shippingCost ? Number(customOrder.shippingCost) : null,
            estimatedDelivery: customOrder.estimatedDelivery,
            sellerNotes: customOrder.sellerNotes,
            createdAt: customOrder.createdAt.toISOString(),
            order: customOrder.order
              ? {
                  id: customOrder.order.id,
                  status: customOrder.order.status,
                  total: Number(customOrder.order.total),
                  paymentMethod: customOrder.order.paymentMethod,
                  trackingCode: customOrder.order.trackingCode,
                }
              : null,
          }}
        />
      </div>
    </CartProvider>
  );
}

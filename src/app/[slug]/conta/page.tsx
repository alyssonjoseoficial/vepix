import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { getLoggedCustomer } from "@/lib/customer-auth";
import { StoreHeader } from "@/components/store/header";
import { CartProvider } from "@/components/store/cart-context";
import { CustomerAccountClient } from "@/components/store/customer-account-client";

export const dynamic = "force-dynamic";

export default async function CustomerAccountPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tenant = await getStorefrontTenantMeta(slug);
  if (!tenant) notFound();

  const customer = await getLoggedCustomer(tenant.id);
  if (!customer) {
    redirect(`/${slug}/entrar?next=/${slug}/conta`);
  }

  const [orders, customOrders] = await Promise.all([
    prisma.order.findMany({
      where: {
        tenantId: tenant.id,
        OR: [{ customerId: customer.id }, { customerEmail: customer.email }],
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        status: true,
        total: true,
        paymentMethod: true,
        trackingCode: true,
        createdAt: true,
        items: {
          select: { productName: true },
          take: 1,
        },
        _count: { select: { items: true } },
      },
    }),
    tenant.enableCustomOrders
      ? prisma.customOrderRequest.findMany({
          where: {
            tenantId: tenant.id,
            OR: [{ customerId: customer.id }, { customerEmail: customer.email }],
          },
          orderBy: { createdAt: "desc" },
          take: 30,
          select: {
            id: true,
            productName: true,
            quantity: true,
            notes: true,
            status: true,
            quotedPrice: true,
            shippingCost: true,
            estimatedDelivery: true,
            orderId: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
  ]);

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
        <CustomerAccountClient
          storeSlug={tenant.slug}
          primaryColor={tenant.primaryColor}
          enableCustomOrders={tenant.enableCustomOrders}
          customer={customer}
          orders={orders.map((o) => ({
            id: o.id,
            status: o.status,
            total: Number(o.total),
            paymentMethod: o.paymentMethod,
            trackingCode: o.trackingCode,
            createdAt: o.createdAt.toISOString(),
            itemsCount: o._count.items,
            firstItemName: o.items[0]?.productName ?? null,
          }))}
          customOrders={customOrders.map((co) => ({
            id: co.id,
            productName: co.productName,
            quantity: co.quantity,
            notes: co.notes,
            status: co.status,
            quotedPrice: co.quotedPrice ? Number(co.quotedPrice) : null,
            shippingCost: co.shippingCost ? Number(co.shippingCost) : null,
            estimatedDelivery: co.estimatedDelivery,
            orderId: co.orderId,
            createdAt: co.createdAt.toISOString(),
          }))}
        />
      </div>
    </CartProvider>
  );
}

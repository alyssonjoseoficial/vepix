import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { StoreCartPage } from "@/components/store/cart-page";

export default async function CartPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tenant = await getStorefrontTenantMeta(slug);
  if (!tenant) notFound();

  const settings = await prisma.storeSettings.findUnique({
    where: { tenantId: tenant.id },
    select: {
      freeShippingMinAmount: true,
    },
  });

  const serializedTenant = {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    primaryColor: tenant.primaryColor,
    secondaryColor: tenant.secondaryColor,
    logoUrl: tenant.logoUrl,
    enableCustomOrders: tenant.enableCustomOrders,
    settings: settings
      ? {
          freeShippingMinAmount: settings.freeShippingMinAmount
            ? Number(settings.freeShippingMinAmount)
            : null,
        }
      : null,
  };

  return <StoreCartPage slug={slug} store={serializedTenant} />;
}

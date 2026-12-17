import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { StoreCheckoutPage } from "@/components/store/checkout-page";

export default async function CheckoutPage({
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
      pixKey: true,
      mpPublicKey: true,
      freeShippingMinAmount: true,
      contactEmail: true,
      contactPhone: true,
    },
  });

  // Nunca envia mpAccessToken nem banners Base64 para o Client Component
  const serializedTenant = {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    primaryColor: tenant.primaryColor,
    secondaryColor: tenant.secondaryColor,
    logoUrl: tenant.logoUrl,
    settings: settings
      ? {
          pixKey: settings.pixKey,
          mpPublicKey: settings.mpPublicKey,
          contactEmail: settings.contactEmail,
          contactPhone: settings.contactPhone,
          freeShippingMinAmount: settings.freeShippingMinAmount
            ? Number(settings.freeShippingMinAmount)
            : null,
        }
      : null,
  };

  return (
    <StoreCheckoutPage
      slug={slug}
      store={serializedTenant}
      pixKey={settings?.pixKey}
    />
  );
}

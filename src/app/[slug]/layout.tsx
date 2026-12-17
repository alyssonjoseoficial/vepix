import { Suspense } from "react";
import { calculateBillingInfo } from "@/lib/billing";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { notFound } from "next/navigation";
import { StoreBlocked } from "@/components/store/store-blocked";
import { FloatingStoreWhatsapp } from "@/components/store/floating-store-whatsapp";
import { StoreVisitTracker } from "@/components/pwa/store-visit-tracker";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getStorefrontTenantMeta(slug);
  if (!tenant) return {};

  return {
    title: tenant.name,
    description: tenant.description || `Bem-vindo à ${tenant.name}`,
    manifest: `/manifest.webmanifest`,
    appleWebApp: {
      capable: true,
      title: tenant.name,
      statusBarStyle: "default",
    },
    formatDetection: {
      telephone: false,
    },
  };
}

export async function generateViewport({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await getStorefrontTenantMeta(slug);

  return {
    themeColor: tenant?.primaryColor || "#ffffff",
    width: "device-width",
    initialScale: 1,
    maximumScale: 1,
  };
}

export default async function StoreLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tenant = await getStorefrontTenantMeta(slug);

  if (!tenant) notFound();

  // Se for inativo administrativamente, block
  if (!tenant.active) {
    return <StoreBlocked storeName={tenant.name} reason="SUSPENDED" />;
  }

  // Verifica billing em memória (zero queries extras)
  const billing = calculateBillingInfo(tenant.createdAt, tenant.subscription);

  if (billing.status === "BLOCKED") {
    return <StoreBlocked storeName={tenant.name} reason="BILLING" />;
  }

  return (
    <>
      <Suspense fallback={null}>
        <StoreVisitTracker
          slug={tenant.slug}
          name={tenant.name}
          logoUrl={tenant.logoUrl}
          primaryColor={tenant.primaryColor}
        />
      </Suspense>
      {children}
      <FloatingStoreWhatsapp
        storeName={tenant.name}
        whatsappNumber={tenant.whatsappNumber}
      />
    </>
  );
}

import { notFound, redirect } from "next/navigation";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { getLoggedCustomer } from "@/lib/customer-auth";
import { StoreHeader } from "@/components/store/header";
import { CartProvider } from "@/components/store/cart-context";
import { CustomerAuthCard } from "@/components/store/customer-auth-card";

export const dynamic = "force-dynamic";

export default async function CustomerLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { slug } = await params;
  const { next } = await searchParams;

  const tenant = await getStorefrontTenantMeta(slug);
  if (!tenant) notFound();

  const logged = await getLoggedCustomer(tenant.id);
  const safeNext =
    next && next.startsWith(`/${slug}`) ? next : `/${slug}/conta`;

  if (logged) {
    redirect(safeNext);
  }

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
        <main className="mx-auto max-w-md px-4 py-10">
          <CustomerAuthCard
            storeSlug={tenant.slug}
            storeName={tenant.name}
            primaryColor={tenant.primaryColor}
            redirectTo={safeNext}
          />
        </main>
      </div>
    </CartProvider>
  );
}

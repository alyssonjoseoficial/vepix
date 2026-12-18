import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { getLoggedCustomer } from "@/lib/customer-auth";
import { StoreHeader } from "@/components/store/header";
import { CartProvider } from "@/components/store/cart-context";
import { CustomOrdersCatalogClient } from "@/components/store/custom-orders-catalog-client";
import { Button } from "@/components/ui/button";
import { ShoppingBag } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StoreCustomOrdersPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const meta = await getStorefrontTenantMeta(slug);
  if (!meta) notFound();

  const headerStore = {
    name: meta.name,
    slug: meta.slug,
    primaryColor: meta.primaryColor,
    logoUrl: meta.logoUrl,
  };

  if (!meta.enableCustomOrders) {
    return (
      <CartProvider storeSlug={meta.slug}>
        <div className="min-h-screen bg-slate-50 pb-20">
          <StoreHeader store={headerStore} hasCustomOrders={false} />
          <main className="mx-auto max-w-xl px-4 py-16 text-center">
            <div className="rounded-3xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Encomendas indisponíveis nesta loja
              </h1>
              <p className="text-sm text-slate-500 leading-relaxed">
                A loja <strong>{meta.name}</strong> opera apenas com compra direta dos produtos disponíveis na vitrine.
              </p>
              <Link href={`/${meta.slug}`} className="inline-block pt-2">
                <Button style={{ backgroundColor: meta.primaryColor }} className="text-white">
                  Voltar para a vitrine
                </Button>
              </Link>
            </div>
          </main>
        </div>
      </CartProvider>
    );
  }

  const [products, loggedCustomer] = await Promise.all([
    prisma.product.findMany({
      where: {
        tenantId: meta.id,
        active: true,
        category: { isCustomOrder: true },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        price: true,
        description: true,
        imageUrls: true,
        categoryId: true,
        category: { select: { name: true } },
      },
    }),
    getLoggedCustomer(meta.id),
  ]);

  const serialized = products.map((p) => ({
    id: p.id,
    name: p.name,
    price: Number(p.price),
    description: p.description,
    imageUrl:
      Array.isArray(p.imageUrls) && p.imageUrls.length > 0 ? String(p.imageUrls[0]) : null,
    categoryId: p.categoryId,
    categoryName: p.category?.name ?? null,
  }));

  return (
    <CartProvider storeSlug={meta.slug}>
      <div className="min-h-screen bg-slate-50 pb-20">
        <StoreHeader store={headerStore} hasCustomOrders={true} />
        <CustomOrdersCatalogClient
          storeSlug={meta.slug}
          storeName={meta.name}
          primaryColor={meta.primaryColor}
          products={serialized}
          customOrderWhatsapp={meta.customOrderWhatsapp}
          loggedCustomer={
            loggedCustomer
              ? { name: loggedCustomer.name, phone: loggedCustomer.phone }
              : null
          }
        />
      </div>
    </CartProvider>
  );
}

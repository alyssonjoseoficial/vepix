import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { StoreHeader } from "@/components/store/header";
import { CartProvider } from "@/components/store/cart-context";
import { CustomOrdersCatalogClient } from "@/components/store/custom-orders-catalog-client";

export const revalidate = 60;

export default async function StoreCustomOrdersPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const meta = await getStorefrontTenantMeta(slug);
  if (!meta) notFound();

  const products = await prisma.product.findMany({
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
  });

  const serialized = products.map((p) => ({
    id: p.id,
    name: p.name,
    price: Number(p.price),
    description: p.description,
    imageUrl: Array.isArray(p.imageUrls) && p.imageUrls.length > 0 ? String(p.imageUrls[0]) : null,
    categoryId: p.categoryId,
    categoryName: p.category?.name ?? null,
  }));

  return (
    <CartProvider storeSlug={meta.slug}>
      <div className="min-h-screen bg-slate-50 pb-20">
        <StoreHeader
          store={{
            name: meta.name,
            slug: meta.slug,
            primaryColor: meta.primaryColor,
            logoUrl: meta.logoUrl,
          }}
          hasCustomOrders={true}
        />
        <CustomOrdersCatalogClient
          storeSlug={meta.slug}
          storeName={meta.name}
          primaryColor={meta.primaryColor}
          products={serialized}
        />
      </div>
    </CartProvider>
  );
}

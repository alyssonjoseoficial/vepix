import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { StoreHeader } from "@/components/store/header";
import { formatCurrency } from "@/lib/utils";
import { ProductDetailClient } from "@/components/store/product-detail-client";
import { ProductGallery } from "@/components/store/product-gallery";
import { CartProvider } from "@/components/store/cart-context";
import { ProductReviews } from "@/components/store/product-reviews";

export const revalidate = 60; // Cache de 1 minuto

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string; productId: string }>;
}) {
  const { slug, productId } = await params;

  const tenant = await getStorefrontTenantMeta(slug);
  if (!tenant) notFound();

  const product = await prisma.product.findUnique({
    where: { id: productId, tenantId: tenant.id },
    include: {
      category: { select: { id: true, name: true, isCustomOrder: true } },
      reviews: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });

  if (!product || !product.active) notFound();

  const price = Number(product.price);
  const comparePrice = product.comparePrice ? Number(product.comparePrice) : null;
  const productImages = Array.isArray(product.imageUrls) ? (product.imageUrls as string[]) : [];
  const isCustomOrder = Boolean(product.category?.isCustomOrder);

  const headerStore = {
    name: tenant.name,
    slug: tenant.slug,
    primaryColor: tenant.primaryColor,
    logoUrl: tenant.logoUrl,
  };

  return (
    <CartProvider storeSlug={tenant.slug}>
      <div className="min-h-screen bg-slate-50 pb-24 md:pb-12">
        <StoreHeader store={headerStore} hasCustomOrders={isCustomOrder} />

        <main className="mx-auto max-w-7xl px-4 py-6 sm:py-10 sm:px-6">
          <div className="grid gap-8 lg:gap-12 lg:grid-cols-12">
            {/* Image Gallery */}
            <div className="lg:col-span-5 w-full">
              <ProductGallery images={productImages} productName={product.name} />
            </div>

            {/* Product Info */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {product.category && (
                  <p className="text-xs sm:text-sm font-semibold text-slate-500 uppercase tracking-wider">
                    {product.category.name}
                  </p>
                )}
                {isCustomOrder && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    Sob Encomenda
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
                {product.name}
              </h1>

              <div className="flex items-baseline gap-3 mb-6">
                <span className="text-3xl sm:text-4xl font-extrabold" style={{ color: tenant.primaryColor }}>
                  {formatCurrency(price)}
                </span>
                {comparePrice && comparePrice > price && (
                  <span className="text-lg sm:text-xl text-slate-400 line-through">
                    {formatCurrency(comparePrice)}
                  </span>
                )}
              </div>

              <div className="prose prose-slate mb-6 max-w-none text-slate-600 text-sm sm:text-base">
                <p className="whitespace-pre-wrap leading-relaxed">{product.description}</p>
              </div>

              <div className="mt-auto">
                <ProductDetailClient
                  product={{
                    id: product.id,
                    name: product.name,
                    price,
                    imageUrl: productImages.length > 0 ? productImages[0] : undefined,
                    stock: product.stock,
                    freeShipping: product.freeShipping,
                    categoryId: product.categoryId,
                    isCustomOrder,
                  }}
                  primaryColor={tenant.primaryColor}
                  storeSlug={tenant.slug}
                  storeName={tenant.name}
                  whatsappNumber={tenant.whatsappNumber}
                />
                {!isCustomOrder && (
                  <p className="mt-4 text-sm text-slate-500">
                    {product.stock > 0 ? `${product.stock} unidades em estoque` : "Produto Esgotado"}
                  </p>
                )}
              </div>
            </div>
          </div>

          <ProductReviews
            productId={product.id}
            tenantId={tenant.id}
            initialReviews={product.reviews}
          />
        </main>
      </div>
    </CartProvider>
  );
}

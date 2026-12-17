import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStorefrontTenantMeta } from "@/lib/tenant";
import { StoreHeader } from "@/components/store/header";
import { ProductCard } from "@/components/store/product-card";
import { CartProvider } from "@/components/store/cart-context";
import { MegaOfferCarousel } from "@/components/store/mega-offer-carousel";
import { CustomHeroCarousel } from "@/components/store/custom-hero-carousel";
import { ActionableBanners } from "@/components/store/actionable-banners";
import { InstallPwaBanner } from "@/components/pwa/install-pwa-banner";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import {
  ShoppingBag,
  Zap,
  Tag,
  Star,
  Package,
  TrendingUp,
  SearchX,
  Sparkles,
  ShieldCheck,
  MessageCircle,
  ArrowRight,
  MapPin,
} from "lucide-react";
import Link from "next/link";

export const revalidate = 60; // Cache de 1 minuto

export default async function StorePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ categoria?: string; q?: string; freteGratis?: string }>;
}) {
  const { slug } = await params;
  const { categoria: selectedCategoryId, q: searchQuery, freteGratis } = await searchParams;
  const isSearching = !!searchQuery;
  const isFreeShipping = freteGratis === "true";

  const meta = await getStorefrontTenantMeta(slug);
  if (!meta) notFound();

  const getCachedStorefrontData = unstable_cache(
    async (tenantId: string) => {
      const [products, categories, settings] = await Promise.all([
        prisma.product.findMany({
          where: { tenantId, active: true },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            name: true,
            slug: true,
            price: true,
            comparePrice: true,
            stock: true,
            imageUrls: true,
            featured: true,
            isMegaOffer: true,
            freeShipping: true,
            categoryId: true,
          },
        }),
        prisma.category.findMany({
          where: { tenantId },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            slug: true,
            isCustomOrder: true,
          },
        }),
        prisma.storeSettings.findUnique({
          where: { tenantId },
          select: {
            heroBannerMode: true,
            heroBannerUrls: true,
            heroBannerLink: true,
            banner1Tag: true,
            banner1Title: true,
            banner1Subtitle: true,
            banner1Color: true,
            banner1Mode: true,
            banner2Tag: true,
            banner2Title: true,
            banner2Subtitle: true,
            banner2Color: true,
            banner2Mode: true,
            freeShippingMinAmount: true,
          },
        }),
      ]);

      const customCategoryIds = new Set(
        categories.filter((c) => c.isCustomOrder).map((c) => c.id)
      );

      return {
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          price: Number(p.price),
          comparePrice: p.comparePrice ? Number(p.comparePrice) : null,
          imageUrl:
            Array.isArray(p.imageUrls) && p.imageUrls.length > 0
              ? String(p.imageUrls[0])
              : null,
          featured: p.featured,
          isMegaOffer: p.isMegaOffer,
          stock: p.stock,
          freeShipping: p.freeShipping,
          categoryId: p.categoryId,
          isCustomOrder: p.categoryId ? customCategoryIds.has(p.categoryId) : false,
        })),
        categories,
        settings: settings
          ? {
              ...settings,
              heroBannerUrls: Array.isArray(settings.heroBannerUrls)
                ? settings.heroBannerUrls.map(String).filter(Boolean)
                : [],
              freeShippingMinAmount: settings.freeShippingMinAmount
                ? Number(settings.freeShippingMinAmount)
                : null,
            }
          : null,
      };
    },
    [`tenant-store-catalog-${slug}`],
    { revalidate: 60, tags: [`store-${slug}`] }
  );

  const catalog = await getCachedStorefrontData(meta.id);
  const hasCustomOrders = catalog.categories.some((c) => c.isCustomOrder);

  const headerStore = {
    name: meta.name,
    slug: meta.slug,
    primaryColor: meta.primaryColor,
    logoUrl: meta.logoUrl,
  };

  const publicSettings = catalog.settings
    ? {
        ...catalog.settings,
        banner1ImageUrl: meta.banner1ImageUrl,
        banner2ImageUrl: meta.banner2ImageUrl,
      }
    : null;

  // Filtros
  const allProducts = catalog.products;
  const featured = allProducts.filter((p) => p.featured);
  const megaOffers = allProducts.filter((p) => p.isMegaOffer);

  // Produtos a exibir na grade principal
  let displayProducts = allProducts;
  if (isFreeShipping) {
    displayProducts = displayProducts.filter((p) => p.freeShipping === true);
  } else if (selectedCategoryId) {
    displayProducts = displayProducts.filter((p) => p.categoryId === selectedCategoryId);
  } else if (!isSearching) {
    displayProducts = displayProducts.filter((p) => !p.featured);
  }

  // Se houver busca, filtra pelo termo de forma inteligente
  if (isSearching) {
    const normalize = (s: string) =>
      s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const queryNorm = normalize(searchQuery.trim());
    const keywords = queryNorm
      .split(/\s+/)
      .map((k) => (k.endsWith("s") ? k.slice(0, -1) : k));

    const categoryMap = new Map(catalog.categories.map((c) => [c.id, normalize(c.name)]));

    const matchedIds = new Set(
      displayProducts
        .filter((p) => {
          const nameNorm = normalize(p.name);
          const catNorm = p.categoryId ? categoryMap.get(p.categoryId) || "" : "";
          const searchSpace = `${nameNorm} ${catNorm}`;
          return (
            searchSpace.includes(queryNorm) ||
            keywords.every((kw) => searchSpace.includes(kw))
          );
        })
        .map((p) => p.id)
    );

    if (matchedIds.size === 0 && searchQuery.trim().length >= 2) {
      const descMatches = await prisma.product.findMany({
        where: {
          tenantId: meta.id,
          active: true,
          description: { contains: searchQuery.trim() },
        },
        select: { id: true },
        take: 40,
      });
      for (const m of descMatches) matchedIds.add(m.id);
    }

    displayProducts = displayProducts.filter((p) => matchedIds.has(p.id));
  }

  const categoryIcons = [Tag, Star, Package, TrendingUp, Zap];
  const storeWhatsappUrl = buildWhatsappUrl(
    meta.whatsappNumber,
    `Olá, ${meta.name}! Vim pela sua loja virtual.`
  );

  return (
    <CartProvider storeSlug={meta.slug}>
      <div className="min-h-screen bg-slate-50 font-sans pb-16">
        <StoreHeader store={headerStore} hasCustomOrders={hasCustomOrders} />

        {/* BANNER INSTALAR PWA */}
        <InstallPwaBanner
          variant="store"
          storeName={meta.name}
          primaryColor={meta.primaryColor}
        />

        {/* BANNERS GRID */}
        {!selectedCategoryId && !isSearching && !isFreeShipping && (
          <section className="mx-auto max-w-7xl px-3 pt-4 sm:px-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {catalog.settings?.heroBannerMode === "CUSTOM" &&
              catalog.settings.heroBannerUrls.length > 0 ? (
                <CustomHeroCarousel
                  images={catalog.settings.heroBannerUrls}
                  tenantName={meta.name}
                  storeSlug={meta.slug}
                  link={catalog.settings.heroBannerLink}
                />
              ) : (
                <MegaOfferCarousel
                  products={megaOffers}
                  tenantName={meta.name}
                  primaryColor={meta.primaryColor}
                  secondaryColor={meta.secondaryColor || undefined}
                  storeSlug={meta.slug}
                />
              )}
              <ActionableBanners settings={publicSettings} storeSlug={meta.slug} />
            </div>
          </section>
        )}

        {/* SELOS DE CONFIANÇA */}
        {!selectedCategoryId && !isSearching && !isFreeShipping && (
          <section className="mx-auto max-w-7xl px-3 mt-4 sm:px-6">
            <div className="grid grid-cols-3 gap-2 sm:gap-4 rounded-2xl border border-slate-200/80 bg-white p-3 sm:p-4 shadow-sm">
              <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 text-center sm:text-left">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] sm:text-xs font-bold text-slate-900">Compra Segura</p>
                  <p className="hidden sm:block text-[11px] text-slate-500">Ambiente protegido</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 text-center sm:text-left">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] sm:text-xs font-bold text-slate-900">Pix & Cartão</p>
                  <p className="hidden sm:block text-[11px] text-slate-500">Aprovação rápida</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 text-center sm:text-left">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-600">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] sm:text-xs font-bold text-slate-900">Atendimento</p>
                  <p className="hidden sm:block text-[11px] text-slate-500">Direto no WhatsApp</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* DESTAQUE AMBIENTE DE ENCOMENDAS */}
        {!selectedCategoryId && !isSearching && !isFreeShipping && hasCustomOrders && (
          <section className="mx-auto max-w-7xl px-3 mt-4 sm:px-6">
            <Link
              href={`/${meta.slug}/encomendas`}
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 p-4 sm:px-6 shadow-sm hover:shadow-md transition group"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-sm">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-extrabold text-amber-950">
                    Pedidos Sob Encomenda via WhatsApp
                  </p>
                  <p className="text-xs text-amber-800/85">
                    Confira nosso ambiente exclusivo de encomendas personalizadas!
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm group-hover:bg-amber-600 transition">
                Acessar Encomendas
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </section>
        )}

        {/* CATEGORY ICONS NAVIGATION */}
        {!isSearching && !isFreeShipping && catalog.categories.length > 0 && (
          <section className="mx-auto max-w-7xl px-3 mt-5 sm:px-6">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-sm">
              <div className="flex gap-3 sm:gap-5 overflow-x-auto pb-1 snap-x">
                <Link
                  href={`/${meta.slug}`}
                  className="flex flex-col items-center gap-1.5 min-w-[72px] snap-start group"
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all group-hover:-translate-y-0.5 ${
                      !selectedCategoryId
                        ? "text-white shadow-md"
                        : "bg-slate-100 text-slate-600"
                    }`}
                    style={!selectedCategoryId ? { backgroundColor: meta.primaryColor } : undefined}
                  >
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <span
                    className={`text-[11px] text-center leading-tight ${
                      !selectedCategoryId ? "font-bold text-slate-900" : "text-slate-600"
                    }`}
                  >
                    Todos
                  </span>
                </Link>

                {catalog.categories.map((cat, index) => {
                  const Icon = cat.isCustomOrder ? Sparkles : categoryIcons[index % categoryIcons.length];
                  const isSelected = selectedCategoryId === cat.id;
                  return (
                    <Link
                      key={cat.id}
                      href={cat.isCustomOrder ? `/${meta.slug}/encomendas` : `/${meta.slug}?categoria=${cat.id}`}
                      className="flex flex-col items-center gap-1.5 min-w-[76px] snap-start group"
                    >
                      <div
                        className={`relative flex h-12 w-12 items-center justify-center rounded-2xl transition-all group-hover:-translate-y-0.5 ${
                          isSelected
                            ? "text-white shadow-md"
                            : cat.isCustomOrder
                            ? "bg-amber-100 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                        style={isSelected ? { backgroundColor: meta.primaryColor } : undefined}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span
                        className={`text-[11px] text-center leading-tight line-clamp-2 ${
                          isSelected ? "font-bold text-slate-900" : "text-slate-600"
                        }`}
                      >
                        {cat.name}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <div id="colecao" className="scroll-mt-24" />

        {/* FEATURED SECTION */}
        {!selectedCategoryId && !isSearching && !isFreeShipping && featured.length > 0 && (
          <section className="mx-auto max-w-7xl px-3 mt-6 sm:px-6">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <span className="h-5 w-1.5 rounded-full" style={{ backgroundColor: meta.primaryColor }} />
                Em Destaque
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {featured.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  storeSlug={meta.slug}
                  primaryColor={meta.primaryColor}
                />
              ))}
            </div>
          </section>
        )}

        {/* ALL / FILTERED PRODUCTS SECTION */}
        <section className="mx-auto max-w-7xl px-3 mt-7 sm:px-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <span className="h-5 w-1.5 rounded-full" style={{ backgroundColor: meta.primaryColor }} />
              {isFreeShipping
                ? "Frete Grátis"
                : isSearching
                ? `Busca por "${searchQuery}"`
                : selectedCategoryId
                ? catalog.categories.find((c) => c.id === selectedCategoryId)?.name
                : "Catálogo da Loja"}
            </h2>
            {(selectedCategoryId || isSearching || isFreeShipping) && (
              <Link
                href={`/${meta.slug}`}
                className="text-xs font-bold text-slate-500 hover:text-slate-900 underline"
              >
                Limpar filtro
              </Link>
            )}
          </div>

          {displayProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
              {isSearching ? (
                <SearchX className="h-12 w-12 text-slate-300 mb-2" />
              ) : (
                <ShoppingBag className="h-12 w-12 text-slate-300 mb-2" />
              )}
              <h3 className="text-sm font-bold text-slate-700">Nenhum produto encontrado</h3>
              {(selectedCategoryId || isSearching || isFreeShipping) && (
                <Link href={`/${meta.slug}`} className="mt-4">
                  <button
                    className="rounded-xl px-6 py-2.5 text-sm font-bold text-white transition hover:opacity-90"
                    style={{ backgroundColor: meta.primaryColor }}
                  >
                    Ver todos os produtos
                  </button>
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {displayProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  storeSlug={meta.slug}
                  primaryColor={meta.primaryColor}
                />
              ))}
            </div>
          )}
        </section>

        {/* FOOTER MODERNO */}
        <footer className="mt-14 border-t border-slate-200 bg-white py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div className="space-y-1">
              <p className="text-base font-extrabold text-slate-900">{meta.name}</p>
              {meta.address && (
                <p className="text-xs text-slate-500 flex items-center justify-center sm:justify-start gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {meta.address}
                </p>
              )}
              <p className="text-xs text-slate-400">
                © {new Date().getFullYear()} {meta.name}. Todos os direitos reservados.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold">
              {storeWhatsappUrl && (
                <a
                  href={storeWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1.5 text-emerald-700 hover:bg-emerald-100 transition"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp da Loja
                </a>
              )}
              {hasCustomOrders && (
                <Link
                  href={`/${meta.slug}/encomendas`}
                  className="text-slate-600 hover:text-slate-900"
                >
                  Encomendas
                </Link>
              )}
              <Link href="/login" className="text-slate-400 hover:text-slate-700">
                Área do Lojista
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </CartProvider>
  );
}

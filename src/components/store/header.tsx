import Link from "next/link";
import { Search, Sparkles } from "lucide-react";
import { HeaderCartButton } from "./header-cart-button";
import { HeaderCustomerButton } from "./header-customer-button";
import { StoreSwitcherLink } from "@/components/pwa/store-switcher-link";

export function StoreHeader({
  store,
  hasCustomOrders = false,
}: {
  store: {
    name: string;
    slug: string;
    primaryColor: string;
    logoUrl?: string | null;
  };
  cartCount?: number;
  hasCustomOrders?: boolean;
}) {
  const resolvedLogo = store.logoUrl
    ? store.logoUrl.startsWith("data:image")
      ? `/api/public/${store.slug}/logo`
      : store.logoUrl
    : null;

  return (
    <header
      className="sticky top-0 z-40 border-b border-white/15 shadow-md backdrop-blur-xl"
      style={{ backgroundColor: `${store.primaryColor}f2` }}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-6 sm:py-3">
        {/* Lado Esquerdo: Logo (+35% maior: 54px mobile / 58px desktop) */}
        <Link
          href={`/${store.slug}`}
          className="flex min-w-0 shrink-0 items-center gap-3 text-white group"
        >
          {resolvedLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resolvedLogo}
              alt={store.name}
              className="h-[54px] w-[54px] sm:h-[58px] sm:w-[58px] shrink-0 rounded-2xl bg-white/95 p-0.5 object-cover shadow-md ring-2 ring-white/30 transition-transform group-hover:scale-105"
            />
          ) : (
            <div className="flex h-[54px] w-[54px] sm:h-[58px] sm:w-[58px] shrink-0 items-center justify-center rounded-2xl bg-white/20 text-xl font-extrabold shadow-md ring-2 ring-white/25">
              {store.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <span className="block max-w-[140px] sm:max-w-[220px] truncate text-base sm:text-lg font-extrabold tracking-tight leading-tight">
              {store.name}
            </span>
            <span className="hidden sm:block text-[11px] text-white/75 font-medium">
              Loja Oficial
            </span>
          </div>
        </Link>

        {/* Centro: Barra de Busca moderna */}
        <form
          action={`/${store.slug}`}
          method="GET"
          className="order-3 flex w-full flex-1 items-center md:order-2 md:max-w-xl"
        >
          <div className="relative w-full">
            <input
              type="search"
              name="q"
              placeholder="Buscar produtos na loja..."
              className="peer w-full rounded-2xl border border-white/20 bg-white/15 py-2.5 pl-4 pr-11 text-sm text-white placeholder-white/75 outline-none transition focus:border-white focus:bg-white focus:text-slate-900 focus:placeholder-slate-400 focus:shadow-lg"
            />
            <button
              type="submit"
              aria-label="Buscar"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-white/80 hover:text-white peer-focus:text-slate-600"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        </form>

        {/* Lado Direito: Encomendas, Trocar Loja (PWA) e Carrinho */}
        <div className="order-2 flex shrink-0 items-center gap-2 md:order-3">
          {hasCustomOrders && (
            <Link
              href={`/${store.slug}/encomendas`}
              className="flex h-10 items-center gap-1.5 rounded-full bg-amber-400/95 px-3.5 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Encomendas</span>
            </Link>
          )}

          <StoreSwitcherLink />

          <HeaderCustomerButton storeSlug={store.slug} />

          <HeaderCartButton storeSlug={store.slug} />
        </div>
      </div>
    </header>
  );
}

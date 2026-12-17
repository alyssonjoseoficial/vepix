"use client";

import Link from "next/link";
import Image from "next/image";
import { formatCurrency } from "@/lib/utils";
import { useCart } from "@/components/store/cart-context";
import { useRouter } from "next/navigation";
import { ShoppingBag, MessageCircle, Plus } from "lucide-react";

export function ProductCard({
  product,
  storeSlug,
  primaryColor,
}: {
  product: {
    id: string;
    name: string;
    slug: string;
    price: { toString(): string } | number | string;
    imageUrl?: string | null;
    comparePrice?: { toString(): string } | number | string | null;
    featured?: boolean;
    stock?: number;
    freeShipping?: boolean;
    isCustomOrder?: boolean;
  };
  storeSlug: string;
  primaryColor: string;
}) {
  const price = Number(product.price);
  const comparePrice = product.comparePrice ? Number(product.comparePrice) : null;
  const discountPercent =
    comparePrice && comparePrice > price
      ? Math.round(((comparePrice - price) / comparePrice) * 100)
      : null;

  const { addItem } = useCart();
  const router = useRouter();

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.isCustomOrder) {
      router.push(`/${storeSlug}/produto/${product.id}`);
      return;
    }
    if (product.stock === 0) return;

    addItem(
      {
        productId: product.id,
        name: product.name,
        price,
        imageUrl: product.imageUrl || undefined,
        freeShipping: product.freeShipping,
      },
      1
    );
    router.push(`/${storeSlug}/carrinho`);
  };

  return (
    <Link
      href={`/${storeSlug}/produto/${product.id}`}
      className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-slate-50/80">
        {product.imageUrl ? (
          product.imageUrl.startsWith("http://") ||
          product.imageUrl.startsWith("https://") ||
          product.imageUrl.startsWith("/") ? (
            <Image
              src={product.imageUrl}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 18vw"
              className="object-contain p-2.5 transition duration-300 group-hover:scale-105"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-contain p-2.5 transition duration-300 group-hover:scale-105"
            />
          )
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-slate-300">
            <ShoppingBag className="mb-1 h-7 w-7 opacity-30" />
          </div>
        )}

        {/* Badges modernas */}
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          {discountPercent && discountPercent >= 5 && (
            <span className="w-fit rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
              -{discountPercent}%
            </span>
          )}
          {product.isCustomOrder && (
            <span className="w-fit rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
              Sob Encomenda
            </span>
          )}
          {product.featured && !product.isCustomOrder && (
            <span className="w-fit rounded-full bg-slate-900/85 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-sm">
              Destaque
            </span>
          )}
          {product.freeShipping && (
            <span className="w-fit rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
              Frete Grátis
            </span>
          )}
          {!product.isCustomOrder && product.stock === 0 && (
            <span className="w-fit rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
              Esgotado
            </span>
          )}
        </div>

        {/* Botão de Ação Rápida — sempre acessível no mobile e suave no desktop */}
        <div className="absolute bottom-2 right-2 transition-all duration-200 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100">
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={!product.isCustomOrder && product.stock === 0}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white shadow-md transition hover:scale-110 disabled:opacity-40"
            style={{ backgroundColor: product.isCustomOrder ? "#25d366" : primaryColor }}
            title={product.isCustomOrder ? "Encomendar no WhatsApp" : "Adicionar ao carrinho"}
            aria-label={product.isCustomOrder ? "Encomendar no WhatsApp" : "Adicionar ao carrinho"}
          >
            {product.isCustomOrder ? (
              <MessageCircle className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <h3 className="line-clamp-2 text-xs sm:text-sm font-semibold leading-snug text-slate-800 group-hover:text-slate-950">
          {product.name}
        </h3>
        <div className="mt-2.5">
          {comparePrice && comparePrice > price && (
            <span className="block text-[11px] text-slate-400 line-through">
              {formatCurrency(comparePrice)}
            </span>
          )}
          <span className="text-base sm:text-lg font-extrabold tracking-tight leading-none" style={{ color: primaryColor }}>
            {formatCurrency(price)}
          </span>
          <div className="mt-1.5 text-[11px] font-medium text-slate-500">
            {product.isCustomOrder
              ? "Pedido via WhatsApp"
              : product.stock && product.stock > 0
              ? `${product.stock} disponíveis`
              : "Estoque indisponível"}
          </div>
        </div>
      </div>
    </Link>
  );
}

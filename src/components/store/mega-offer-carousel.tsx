"use client";

import { useState, useEffect } from "react";
import { ArrowRight } from "lucide-react";
import Image from "next/image";

interface MegaOfferProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  imageUrl: string | null;
}

interface MegaOfferCarouselProps {
  products: MegaOfferProduct[];
  tenantName: string;
  primaryColor: string;
  secondaryColor?: string;
  storeSlug: string;
}

export function MegaOfferCarousel({ products, tenantName, primaryColor, secondaryColor, storeSlug }: MegaOfferCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (products.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % products.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [products.length]);

  if (products.length === 0) {
    // Fallback: static modern hero if no mega offers
    return (
      <div
        className="col-span-1 md:col-span-2 relative h-52 sm:h-60 md:h-72 w-full overflow-hidden rounded-2xl flex items-center px-6 sm:px-9 shadow-md"
        style={{ background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor || "#0f172a"})` }}
      >
        <div className="relative z-10 text-white w-full md:w-3/4">
          <div className="inline-flex items-center gap-1 bg-white/20 backdrop-blur-sm text-[11px] font-extrabold tracking-wider text-white px-3 py-1 mb-2.5 rounded-full">
            VITRINE OFICIAL
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold uppercase leading-tight tracking-tight">
            Ofertas Especiais
            <br /> {tenantName}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-white/90 font-medium">
            Compre online com praticidade, segurança e entrega rápida
          </p>
          <a
            href="#colecao"
            className="mt-4 inline-flex items-center gap-1.5 bg-white px-5 py-2 text-xs sm:text-sm font-bold text-slate-900 rounded-full shadow-md hover:bg-slate-100 transition"
          >
            Explorar catálogo <ArrowRight className="h-4 w-4" />
          </a>
        </div>
        <div className="absolute right-0 top-0 bottom-0 w-1/2 bg-white/10 blur-3xl transform skew-x-12 translate-x-10 pointer-events-none" />
      </div>
    );
  }

  const currentProduct = products[currentIndex];

  return (
    <div
      className="col-span-1 md:col-span-2 relative h-52 sm:h-60 md:h-72 w-full overflow-hidden rounded-2xl flex items-center px-5 sm:px-8 transition-colors duration-500 shadow-md"
      style={{ background: `linear-gradient(135deg, ${primaryColor}, ${secondaryColor || "#0f172a"})` }}
    >
      <div className="relative z-10 text-white w-3/5 sm:w-3/5 lg:w-2/3">
        <div className="inline-block bg-[#ffeb3b] text-[10px] sm:text-xs font-black text-slate-900 px-2.5 py-0.5 mb-2 rounded-full shadow-sm">
          ⚡ MEGA OFERTA
        </div>
        <h1
          className="text-xl sm:text-3xl md:text-4xl font-extrabold uppercase leading-tight line-clamp-2 tracking-tight"
          title={currentProduct.name}
        >
          {currentProduct.name}
        </h1>
        <p className="mt-1.5 text-lg sm:text-2xl font-extrabold text-white">
          R$ {currentProduct.price.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
        <a
          href={`/${storeSlug}/produto/${currentProduct.id}`}
          className="mt-3 sm:mt-4 inline-flex items-center gap-1.5 bg-white px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-slate-900 rounded-full shadow-md hover:bg-slate-100 transition"
        >
          Ver oferta <ArrowRight className="h-4 w-4" />
        </a>

        {/* Carousel indicators */}
        {products.length > 1 && (
          <div className="flex gap-1.5 mt-4 sm:mt-5">
            {products.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setCurrentIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${idx === currentIndex ? "w-6 bg-white" : "w-2 bg-white/40 hover:bg-white/60"}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Product Image */}
      {currentProduct.imageUrl && (
        <div className="absolute right-[-10px] sm:right-2 top-1/2 -translate-y-1/2 w-[44%] sm:w-[42%] h-[90%] drop-shadow-2xl transition-all duration-500 ease-in-out pointer-events-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={currentProduct.id}
            src={currentProduct.imageUrl}
            alt={currentProduct.name}
            className="w-full h-full object-contain"
          />
        </div>
      )}

      <div className="absolute right-0 top-0 bottom-0 w-1/2 bg-white/5 blur-3xl transform skew-x-12 translate-x-10 pointer-events-none" />
    </div>
  );
}

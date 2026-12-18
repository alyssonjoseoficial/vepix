"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { MessageCircle, Sparkles, ArrowLeft, ShoppingBag, PlusCircle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import { CustomOrderModal } from "./custom-order-modal";

interface CustomOrderProduct {
  id: string;
  name: string;
  price: number;
  imageUrl: string | null;
  categoryId: string | null;
  categoryName: string | null;
  description: string;
}

export function CustomOrdersCatalogClient({
  storeSlug,
  storeName,
  primaryColor,
  products,
  customOrderWhatsapp,
  loggedCustomer,
}: {
  storeSlug: string;
  storeName: string;
  primaryColor: string;
  products: CustomOrderProduct[];
  customOrderWhatsapp?: string | null;
  loggedCustomer?: { name?: string | null; phone?: string | null } | null;
}) {
  const [selectedProduct, setSelectedProduct] = useState<CustomOrderProduct | null>(null);
  const [isFreeformOpen, setIsFreeformOpen] = useState(false);

  const directWhatsappUrl = buildWhatsappUrl(
    customOrderWhatsapp,
    `Olá, ${storeName}! Gostaria de tirar uma dúvida ou combinar uma encomenda.`
  );

  return (
    <main className="mx-auto max-w-7xl px-3 sm:px-6 py-6 sm:py-10 space-y-8">
      {/* Banner do Ambiente de Encomendas */}
      <section
        className="relative overflow-hidden rounded-3xl p-6 sm:p-10 text-white shadow-xl"
        style={{ background: `linear-gradient(135deg, ${primaryColor}, #0f172a)` }}
      >
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/${storeSlug}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white hover:bg-white/25 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar para a vitrine
            </Link>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/30 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-200">
              <Sparkles className="h-3.5 w-3.5" />
              Ambiente de Encomendas
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Faça sua encomenda sob medida na {storeName}
          </h1>
          <p className="text-sm sm:text-base text-white/85">
            Escolha um dos itens sob encomenda abaixo ou solicite algo específico do jeito que você precisa. O pedido fica registrado e vai direto para o WhatsApp de encomendas!
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setIsFreeformOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-extrabold text-slate-900 shadow-lg hover:bg-slate-100 transition"
            >
              <PlusCircle className="h-5 w-5" style={{ color: primaryColor }} />
              Encomendar Algo Específico
            </button>

            {directWhatsappUrl && (
              <a
                href={directWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#25d366] px-5 py-3 text-sm font-bold text-white shadow-lg hover:bg-[#1fb857] transition"
              >
                <MessageCircle className="h-5 w-5" />
                WhatsApp de Encomendas
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Grade de produtos sob encomenda */}
      {products.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 sm:p-12 text-center shadow-sm space-y-3">
          <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
          <h2 className="text-lg font-bold text-slate-800">
            Quer encomendar algo personalizado?
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Clique abaixo para descrever exatamente o produto, medidas, cores ou detalhes da sua encomenda.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setIsFreeformOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-md transition hover:opacity-90"
              style={{ backgroundColor: primaryColor }}
            >
              <PlusCircle className="h-4 w-4" />
              Solicitar Encomenda Específica
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
          {products.map((item) => (
            <div
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-sm hover:shadow-md transition"
            >
              <Link
                href={`/${storeSlug}/produto/${item.id}`}
                className="relative aspect-square w-full bg-slate-50 overflow-hidden"
              >
                {item.imageUrl ? (
                  item.imageUrl.startsWith("http") || item.imageUrl.startsWith("/") ? (
                    <Image
                      src={item.imageUrl}
                      alt={item.name}
                      fill
                      sizes="(max-width: 640px) 50vw, 25vw"
                      className="object-contain p-3 transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      loading="lazy"
                      className="h-full w-full object-contain p-3"
                    />
                  )
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-300">
                    <ShoppingBag className="h-8 w-8 opacity-40" />
                  </div>
                )}
                <span className="absolute left-2 top-2 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                  Sob Encomenda
                </span>
              </Link>

              <div className="flex flex-1 flex-col justify-between p-3 sm:p-4 gap-3">
                <div>
                  {item.categoryName && (
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {item.categoryName}
                    </p>
                  )}
                  <Link href={`/${storeSlug}/produto/${item.id}`}>
                    <h3 className="mt-0.5 line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-blue-600 transition">
                      {item.name}
                    </h3>
                  </Link>
                  <p className="mt-1.5 text-base font-extrabold" style={{ color: primaryColor }}>
                    {formatCurrency(item.price)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedProduct(item)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#25d366] py-2.5 px-3 text-xs font-bold text-white shadow-sm hover:bg-[#1fb857] transition"
                >
                  <MessageCircle className="h-4 w-4" />
                  Encomendar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedProduct && (
        <CustomOrderModal
          isOpen={true}
          onClose={() => setSelectedProduct(null)}
          storeSlug={storeSlug}
          storeName={storeName}
          primaryColor={primaryColor}
          defaultCustomer={loggedCustomer}
          product={{
            id: selectedProduct.id,
            categoryId: selectedProduct.categoryId,
            name: selectedProduct.name,
            price: selectedProduct.price,
          }}
        />
      )}

      {isFreeformOpen && (
        <CustomOrderModal
          isOpen={true}
          onClose={() => setIsFreeformOpen(false)}
          storeSlug={storeSlug}
          storeName={storeName}
          primaryColor={primaryColor}
          defaultCustomer={loggedCustomer}
        />
      )}
    </main>
  );
}

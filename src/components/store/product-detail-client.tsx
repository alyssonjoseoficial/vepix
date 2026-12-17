"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/components/store/cart-context";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Truck, MapPin, MessageCircle, Sparkles } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import { CustomOrderModal } from "./custom-order-modal";

export function ProductDetailClient({
  product,
  primaryColor,
  storeSlug,
  storeName,
  whatsappNumber,
}: {
  product: {
    id: string;
    name: string;
    price: number;
    imageUrl?: string;
    stock: number;
    freeShipping?: boolean;
    categoryId?: string | null;
    isCustomOrder?: boolean;
  };
  primaryColor: string;
  storeSlug: string;
  storeName?: string;
  whatsappNumber?: string | null;
}) {
  const { addItem } = useCart();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [cep, setCep] = useState("");
  const [shippingResult, setShippingResult] = useState<{ pac: string; sedex: string } | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isCustomOrderOpen, setIsCustomOrderOpen] = useState(false);

  const doubtWhatsappUrl = buildWhatsappUrl(
    whatsappNumber,
    `Olá${storeName ? `, ${storeName}` : ""}! Tenho uma dúvida sobre o produto *${product.name}* (${formatCurrency(product.price)}).`
  );

  function handleAdd() {
    if (product.stock <= 0) return;
    addItem(
      {
        productId: product.id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageUrl,
        freeShipping: product.freeShipping,
      },
      quantity
    );
    router.push(`/${storeSlug}/carrinho`);
  }

  function handleCalculateShipping() {
    if (cep.length < 8) return;
    setIsCalculating(true);
    setTimeout(() => {
      setShippingResult({
        pac: "R$ 25,90 (5 a 7 dias úteis)",
        sedex: "R$ 45,50 (2 a 3 dias úteis)",
      });
      setIsCalculating(false);
    }, 600);
  }

  function handleCepChange(e: React.ChangeEvent<HTMLInputElement>) {
    let val = e.target.value.replace(/\D/g, "");
    if (val.length > 5) {
      val = val.substring(0, 5) + "-" + val.substring(5, 8);
    }
    setCep(val);
  }

  return (
    <div className="flex flex-col gap-5 mt-6">
      {product.isCustomOrder ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <Sparkles className="h-4 w-4 text-amber-600" />
            Produto Sob Encomenda
          </div>
          <p className="text-xs text-amber-800/90 leading-relaxed">
            Este item é feito sob encomenda. Clique abaixo para informar os detalhes do seu pedido e concluir diretamente pelo WhatsApp da loja.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {product.freeShipping ? (
            <div className="flex items-center gap-3 text-emerald-700">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                <Truck className="h-5 w-5" />
              </div>
              <div>
                <p className="font-bold">Frete Grátis</p>
                <p className="text-xs text-emerald-600/80">Disponível para todo o Brasil</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2 text-slate-700 font-semibold">
                <MapPin className="h-4 w-4" />
                <span className="text-sm">Calcular Frete</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="00000-000"
                  value={cep}
                  onChange={handleCepChange}
                  maxLength={9}
                  className="h-10 w-full flex-1 rounded-xl border border-slate-200 px-3 text-sm focus:border-slate-400 focus:outline-none"
                />
                <Button
                  onClick={handleCalculateShipping}
                  disabled={isCalculating || cep.length < 9}
                  variant="secondary"
                  className="h-10 px-4 text-sm"
                >
                  {isCalculating ? "Calculando..." : "Calcular"}
                </Button>
              </div>

              {shippingResult && (
                <div className="mt-1 rounded-xl bg-slate-50 p-3 space-y-2 text-sm text-slate-700 border border-slate-100">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">PAC</span>
                    <span className="text-slate-500">{shippingResult.pac}</span>
                  </div>
                  <div className="h-px w-full bg-slate-200" />
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Sedex</span>
                    <span className="text-slate-500">{shippingResult.sedex}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Ações Desktop / Inline */}
      <div className="flex flex-wrap items-center gap-3">
        {product.isCustomOrder ? (
          <Button
            type="button"
            onClick={() => setIsCustomOrderOpen(true)}
            className="h-12 flex-1 sm:flex-none gap-2 rounded-xl px-6 text-sm font-bold text-white shadow-md"
            style={{ backgroundColor: "#25d366" }}
          >
            <MessageCircle className="h-5 w-5" />
            Encomendar pelo WhatsApp
          </Button>
        ) : (
          <>
            <input
              type="number"
              min={1}
              max={product.stock}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="h-12 w-20 rounded-xl border border-slate-200 px-3 text-center font-semibold"
              disabled={product.stock <= 0}
            />
            <Button
              onClick={handleAdd}
              disabled={product.stock <= 0}
              className="h-12 flex-1 sm:flex-none gap-2 rounded-xl px-6 text-sm font-bold text-white shadow-md"
              style={{ backgroundColor: primaryColor }}
            >
              <ShoppingCart className="h-4 w-4" />
              {product.stock > 0 ? "Adicionar ao carrinho" : "Esgotado"}
            </Button>
          </>
        )}

        {doubtWhatsappUrl && !product.isCustomOrder && (
          <a
            href={doubtWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-bold text-emerald-700 hover:bg-emerald-100 transition"
          >
            <MessageCircle className="h-4 w-4" />
            Dúvidas no WhatsApp
          </a>
        )}
      </div>

      {/* Barra Fixa Mobile para compra com 1 mão */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md shadow-[0_-4px_20px_rgba(0,0,0,0.06)] md:hidden">
        <div>
          <p className="text-[11px] font-medium text-slate-500">Preço</p>
          <p className="text-lg font-extrabold" style={{ color: primaryColor }}>
            {formatCurrency(product.price)}
          </p>
        </div>
        {product.isCustomOrder ? (
          <Button
            type="button"
            onClick={() => setIsCustomOrderOpen(true)}
            className="h-11 flex-1 gap-2 rounded-xl text-sm font-bold text-white"
            style={{ backgroundColor: "#25d366" }}
          >
            <MessageCircle className="h-4 w-4" />
            Encomendar
          </Button>
        ) : (
          <Button
            onClick={handleAdd}
            disabled={product.stock <= 0}
            className="h-11 flex-1 gap-2 rounded-xl text-sm font-bold text-white"
            style={{ backgroundColor: primaryColor }}
          >
            <ShoppingCart className="h-4 w-4" />
            {product.stock > 0 ? "Comprar Agora" : "Esgotado"}
          </Button>
        )}
      </div>

      <CustomOrderModal
        isOpen={isCustomOrderOpen}
        onClose={() => setIsCustomOrderOpen(false)}
        storeSlug={storeSlug}
        primaryColor={primaryColor}
        product={{
          id: product.id,
          categoryId: product.categoryId,
          name: product.name,
          price: product.price,
        }}
      />
    </div>
  );
}

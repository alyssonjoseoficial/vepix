"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { sendCustomOrderQuote } from "@/lib/actions/custom-orders";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import {
  DollarSign,
  MessageCircle,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
} from "lucide-react";

interface CustomOrderQuoteFormProps {
  requestId: string;
  storeSlug: string;
  initialQuotedPrice: number | null;
  initialShippingCost: number | null;
  initialEstimatedDelivery: string | null;
  initialSellerNotes: string | null;
  isPaid: boolean;
  existingWhatsappUrl: string | null;
}

export function CustomOrderQuoteForm({
  requestId,
  storeSlug,
  initialQuotedPrice,
  initialShippingCost,
  initialEstimatedDelivery,
  initialSellerNotes,
  isPaid,
  existingWhatsappUrl,
}: CustomOrderQuoteFormProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [quotedPrice, setQuotedPrice] = useState(
    initialQuotedPrice !== null ? String(initialQuotedPrice) : ""
  );
  const [shippingCost, setShippingCost] = useState(
    initialShippingCost !== null ? String(initialShippingCost) : "0"
  );
  const [estimatedDelivery, setEstimatedDelivery] = useState(initialEstimatedDelivery || "");
  const [sellerNotes, setSellerNotes] = useState(initialSellerNotes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(existingWhatsappUrl);
  const [copied, setCopied] = useState(false);

  const hasQuote = initialQuotedPrice !== null && initialQuotedPrice > 0;
  const totalDisplay =
    (initialQuotedPrice ?? 0) + (initialShippingCost ?? 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const parsedPrice = parseFloat(quotedPrice.replace(",", "."));
    const parsedShipping = parseFloat((shippingCost || "0").replace(",", ".")) || 0;

    const res = await sendCustomOrderQuote(requestId, {
      quotedPrice: parsedPrice,
      shippingCost: parsedShipping,
      estimatedDelivery,
      sellerNotes,
    });

    setSaving(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    if (res.whatsappUrl) {
      setWhatsappUrl(res.whatsappUrl);
    }
    setOpen(false);
    router.refresh();
  }

  function handleCopyPaymentLink() {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/${storeSlug}/encomenda/${requestId}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
      {/* Resumo do Orçamento + Ações rápidas */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {hasQuote ? (
            <>
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 font-bold text-emerald-800">
                <DollarSign className="h-3.5 w-3.5" />
                Orçamento: {formatCurrency(totalDisplay)}
              </span>
              {initialEstimatedDelivery && (
                <span className="text-slate-500">
                  Prazo: <strong className="text-slate-700">{initialEstimatedDelivery}</strong>
                </span>
              )}
            </>
          ) : (
            <span className="text-amber-700 font-medium">
              Nenhum orçamento enviado ainda — defina o valor para liberar o pagamento seguro na loja.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasQuote && !isPaid && (
            <>
              <button
                type="button"
                onClick={handleCopyPaymentLink}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Link copiado!" : "Copiar link de pagamento"}
              </button>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25d366] px-3 text-xs font-bold text-white shadow-sm hover:bg-[#1fb857] transition"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Enviar Link no WhatsApp
                </a>
              )}
            </>
          )}

          {!isPaid && (
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700 hover:bg-blue-100 transition"
            >
              <DollarSign className="h-3.5 w-3.5" />
              {hasQuote ? "Editar Orçamento" : "Enviar Orçamento"}
              {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>
      </div>

      {open && !isPaid && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
            <ShieldCheck className="h-4 w-4 text-blue-600" />
            Definir Orçamento Oficial (libera pagamento seguro PIX/Cartão na loja)
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <Label htmlFor={`qp-${requestId}`} className="text-xs">
                Valor da Encomenda (R$) *
              </Label>
              <Input
                id={`qp-${requestId}`}
                type="number"
                step="0.01"
                min="0.01"
                required
                value={quotedPrice}
                onChange={(e) => setQuotedPrice(e.target.value)}
                placeholder="Ex: 149.90"
                className="bg-white h-9 text-sm"
              />
            </div>
            <div>
              <Label htmlFor={`qs-${requestId}`} className="text-xs">
                Frete (R$) — 0 p/ grátis
              </Label>
              <Input
                id={`qs-${requestId}`}
                type="number"
                step="0.01"
                min="0"
                value={shippingCost}
                onChange={(e) => setShippingCost(e.target.value)}
                placeholder="0.00"
                className="bg-white h-9 text-sm"
              />
            </div>
            <div>
              <Label htmlFor={`qe-${requestId}`} className="text-xs">
                Prazo de Produção / Entrega
              </Label>
              <Input
                id={`qe-${requestId}`}
                value={estimatedDelivery}
                onChange={(e) => setEstimatedDelivery(e.target.value)}
                placeholder="Ex: 5 dias úteis"
                className="bg-white h-9 text-sm"
              />
            </div>
          </div>

          <div>
            <Label htmlFor={`qn-${requestId}`} className="text-xs">
              Detalhes do Orçamento (visível ao cliente)
            </Label>
            <Textarea
              id={`qn-${requestId}`}
              value={sellerNotes}
              onChange={(e) => setSellerNotes(e.target.value)}
              placeholder="Ex: Impressão 3D em resina 15cm com pintura personalizada..."
              className="bg-white min-h-[70px] text-sm"
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-600">{error}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Salvando..." : "Salvar Orçamento e Liberar Pagamento"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

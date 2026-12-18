"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createCustomOrderRequest } from "@/lib/actions/custom-orders";
import { CustomerAuthCard } from "@/components/store/customer-auth-card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { MessageCircle, X, CheckCircle2, ShieldCheck, ExternalLink } from "lucide-react";

interface CustomOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeSlug: string;
  storeName?: string;
  primaryColor: string;
  defaultCustomer?: {
    name?: string | null;
    phone?: string | null;
  } | null;
  onCreated?: () => void;
  product?: {
    id?: string | null;
    categoryId?: string | null;
    name: string;
    price?: number;
  };
}

export function CustomOrderModal({
  isOpen,
  onClose,
  storeSlug,
  storeName = "a loja",
  primaryColor,
  defaultCustomer,
  onCreated,
  product,
}: CustomOrderModalProps) {
  const [checkingAuth, setCheckingAuth] = useState(!defaultCustomer);
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(defaultCustomer));
  const [customerName, setCustomerName] = useState(defaultCustomer?.name || "");
  const [customerPhone, setCustomerPhone] = useState(defaultCustomer?.phone || "");
  const [productName, setProductName] = useState(product?.name || "");
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successUrl, setSuccessUrl] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen || defaultCustomer) return;
    let cancelled = false;
    fetch(`/api/public/${storeSlug}/me`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { customer: null }))
      .then((data) => {
        if (cancelled) return;
        if (data?.customer) {
          setIsAuthenticated(true);
          if (data.customer.name) setCustomerName(data.customer.name);
        } else {
          setIsAuthenticated(false);
        }
        setCheckingAuth(false);
      })
      .catch(() => {
        if (!cancelled) setCheckingAuth(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, storeSlug, defaultCustomer]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await createCustomOrderRequest(storeSlug, {
      productId: product?.id ?? null,
      categoryId: product?.categoryId ?? null,
      productName: product?.name || productName,
      customerName,
      customerPhone,
      quantity,
      notes,
    });

    setLoading(false);

    if (res.error) {
      if ("code" in res && res.code === "AUTH_REQUIRED") {
        setIsAuthenticated(false);
      }
      setError(res.error);
      return;
    }

    setSubmitted(true);
    setSuccessUrl(res.whatsappUrl || null);
    setCreatedId(res.requestId || null);
    onCreated?.();

    if (res.whatsappUrl) {
      window.open(res.whatsappUrl, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: primaryColor }}
            >
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Solicitar Encomenda</h3>
              <p className="text-xs text-slate-500">
                Orçamento e pagamento seguro direto na sua conta
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {checkingAuth ? (
          <div className="py-12 text-center text-sm text-slate-500 animate-pulse">
            Verificando sua conta...
          </div>
        ) : !isAuthenticated ? (
          <div className="mt-4">
            <p className="mb-3 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              <strong>Segurança garantida:</strong> entre ou crie sua conta para registrar sua encomenda, acompanhar o orçamento e pagar com segurança dentro da loja.
            </p>
            <CustomerAuthCard
              storeSlug={storeSlug}
              storeName={storeName}
              primaryColor={primaryColor}
              onAuthenticated={(c) => {
                setIsAuthenticated(true);
                setCustomerName(c.name || "");
                setCustomerPhone(c.phone || "");
                setError(null);
              }}
            />
          </div>
        ) : submitted ? (
          <div className="py-6 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
            <h4 className="text-xl font-bold text-slate-900">Encomenda registrada!</h4>
            <p className="text-sm text-slate-600">
              Alinhe os detalhes pelo WhatsApp com a loja. Assim que o lojista enviar o orçamento oficial, você receberá o link para aprovar e pagar com segurança na sua conta.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              {createdId && (
                <Link
                  href={`/${storeSlug}/encomenda/${createdId}`}
                  onClick={onClose}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold text-white shadow-md transition hover:opacity-90"
                  style={{ backgroundColor: primaryColor }}
                >
                  <ExternalLink className="h-4 w-4" />
                  Acompanhar Minha Encomenda
                </Link>
              )}
              {successUrl && (
                <a
                  href={successUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#25d366] text-sm font-bold text-white shadow-md hover:bg-[#1fb857] transition"
                >
                  <MessageCircle className="h-5 w-5" />
                  Alinhar Detalhes no WhatsApp
                </a>
              )}
              <Button type="button" variant="outline" onClick={onClose} className="w-full">
                Fechar
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {product?.name ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <p className="text-[11px] font-semibold uppercase text-slate-400">Item selecionado</p>
                <p className="font-bold text-slate-900">{product.name}</p>
              </div>
            ) : (
              <div>
                <Label htmlFor="co-item">O que você deseja encomendar?</Label>
                <Input
                  id="co-item"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  required
                  placeholder="Ex: Peça 3D personalizada, Bolo 2kg, Camiseta sob medida..."
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="co-name">Seu Nome</Label>
                <Input
                  id="co-name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  required
                  placeholder="Como podemos te chamar?"
                />
              </div>
              <div>
                <Label htmlFor="co-phone">Seu WhatsApp</Label>
                <Input
                  id="co-phone"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  required
                  placeholder="(00) 90000-0000"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="co-qty">Quantidade</Label>
              <Input
                id="co-qty"
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-28"
              />
            </div>

            <div>
              <Label htmlFor="co-notes">Detalhes / Personalização / Data desejada</Label>
              <Textarea
                id="co-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Informe tamanho, cor, sabor, texto personalizado ou data de entrega desejada..."
                className="min-h-[90px]"
              />
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-xl text-sm font-bold text-white gap-2 shadow-lg"
              style={{ backgroundColor: "#25d366" }}
            >
              <MessageCircle className="h-5 w-5" />
              {loading ? "Registrando..." : "Registrar Encomenda e Abrir WhatsApp"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

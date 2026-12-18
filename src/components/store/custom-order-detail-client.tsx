"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { initMercadoPago, Payment } from "@mercadopago/sdk-react";
import { payCustomOrder } from "@/lib/actions/payments";
import type { LoggedCustomerProfile } from "@/lib/customer-auth";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  MessageCircle,
  Package,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";

function formatCepValue(raw?: string | null): string {
  const digits = (raw || "").replace(/\D/g, "").slice(0, 8);
  if (digits.length > 5) return `${digits.slice(0, 5)}-${digits.slice(5, 8)}`;
  return digits;
}

const STEPS = [
  { key: "NEW", label: "Solicitada" },
  { key: "QUOTED", label: "Orçamento" },
  { key: "PAID", label: "Paga" },
  { key: "IN_PROGRESS", label: "Em Produção" },
  { key: "COMPLETED", label: "Concluída" },
] as const;

function getStepIndex(status: string): number {
  const idx = STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 0 : idx;
}

interface CustomOrderDetailProps {
  store: {
    slug: string;
    name: string;
    primaryColor: string;
    mpPublicKey: string | null;
    customOrderWhatsapp: string | null;
  };
  customer: LoggedCustomerProfile;
  customOrder: {
    id: string;
    productName: string;
    quantity: number;
    notes: string | null;
    status: string;
    quotedPrice: number | null;
    shippingCost: number | null;
    estimatedDelivery: string | null;
    sellerNotes: string | null;
    createdAt: string;
    order: {
      id: string;
      status: string;
      total: number;
      paymentMethod: string | null;
      trackingCode: string | null;
    } | null;
  };
}

export function CustomOrderDetailClient({
  store,
  customer,
  customOrder,
}: CustomOrderDetailProps) {
  const router = useRouter();
  const [customerName, setCustomerName] = useState(customer.name || "");
  const [customerPhone, setCustomerPhone] = useState(customer.phone || "");
  const [cep, setCep] = useState(formatCepValue(customer.zipCode));
  const [stateVal, setStateVal] = useState(customer.state || "");
  const [city, setCity] = useState(customer.city || "");
  const [neighborhood, setNeighborhood] = useState(customer.neighborhood || "");
  const [street, setStreet] = useState(customer.street || "");
  const [complement, setComplement] = useState(customer.complement || "");
  const [lookingUpCep, setLookingUpCep] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<"PIX" | "CARD">("PIX");
  const [payStep, setPayStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (store.mpPublicKey) {
      initMercadoPago(store.mpPublicKey, { locale: "pt-BR" });
    }
  }, [store.mpPublicKey]);

  const quotedPrice = customOrder.quotedPrice ?? 0;
  const shippingCost = customOrder.shippingCost ?? 0;
  const totalAmount = quotedPrice + shippingCost;
  const isCanceled = customOrder.status === "CANCELED";
  const isPaid =
    customOrder.status === "PAID" ||
    customOrder.status === "IN_PROGRESS" ||
    customOrder.status === "COMPLETED" ||
    customOrder.order?.status === "PAID";
  const canPay =
    !isCanceled && !isPaid && customOrder.status === "QUOTED" && quotedPrice > 0;

  const activeStepIdx = getStepIndex(customOrder.status);

  const whatsappUrl = buildWhatsappUrl(
    store.customOrderWhatsapp,
    `Olá, ${store.name}! Sobre minha encomenda #${customOrder.id.slice(-6).toUpperCase()} (${customOrder.quantity}x ${customOrder.productName}): `
  );

  async function fetchViaCep(digits: string) {
    if (digits.length !== 8) return;
    setLookingUpCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (!data.erro) {
        if (data.uf) setStateVal(data.uf);
        if (data.localidade) setCity(data.localidade);
        if (data.bairro) setNeighborhood(data.bairro);
        if (data.logradouro) setStreet(data.logradouro);
      }
    } catch {
      // silencioso
    } finally {
      setLookingUpCep(false);
    }
  }

  function buildAddressPayload() {
    const formattedFullAddress = [
      street.trim(),
      complement.trim(),
      neighborhood.trim(),
      city.trim() && stateVal.trim()
        ? `${city.trim()} - ${stateVal.trim().toUpperCase()}`
        : city.trim(),
    ]
      .filter(Boolean)
      .join(", ");

    return {
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      shippingZipCode: cep.trim(),
      shippingState: stateVal.trim().toUpperCase(),
      shippingCity: city.trim(),
      shippingNeighborhood: neighborhood.trim(),
      shippingStreet: street.trim(),
      shippingComplement: complement.trim(),
      shippingAddress: formattedFullAddress,
    };
  }

  async function executePayment(param: {
    isDirectPix?: boolean;
    formData?: Record<string, unknown>;
  }) {
    setLoading(true);
    setError(null);

    const plainParam = JSON.parse(
      JSON.stringify({
        isDirectPix: param.isDirectPix,
        formData: param.formData,
      })
    );

    const res = await payCustomOrder(
      store.slug,
      customOrder.id,
      plainParam,
      buildAddressPayload()
    );

    if (res.error) {
      setError(res.error);
      setLoading(false);
      return;
    }

    router.push(`/${store.slug}/pedido/${res.orderId}`);
  }

  function handleContinuePay(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (paymentMethod === "PIX") {
      executePayment({ isDirectPix: true });
    } else {
      setPayStep(2);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/${store.slug}/conta`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para Minha Conta
        </Link>
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#25d366] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#1fb857] transition"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Falar sobre esta encomenda
          </a>
        )}
      </div>

      {/* Cabeçalho e Timeline Visual */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                <Sparkles className="h-3 w-3" />
                Encomenda #{customOrder.id.slice(-6).toUpperCase()}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                {new Date(customOrder.createdAt).toLocaleDateString("pt-BR")}
              </span>
            </div>
            <h1 className="mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-900">
              {customOrder.quantity}x {customOrder.productName}
            </h1>
          </div>

          {quotedPrice > 0 && (
            <div className="text-left sm:text-right">
              <p className="text-xs font-semibold text-slate-400 uppercase">Valor Total</p>
              <p className="text-2xl font-extrabold" style={{ color: store.primaryColor }}>
                {formatCurrency(totalAmount)}
              </p>
            </div>
          )}
        </div>

        {/* Barra de Progresso Visual */}
        {isCanceled ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
            <XCircle className="h-5 w-5 shrink-0" />
            Esta encomenda foi cancelada.
          </div>
        ) : (
          <div className="pt-2">
            <div className="grid grid-cols-5 gap-1 sm:gap-2">
              {STEPS.map((s, idx) => {
                const done = idx <= activeStepIdx;
                return (
                  <div key={s.key} className="flex flex-col items-center text-center gap-1.5">
                    <div
                      className={`h-2 w-full rounded-full transition-colors ${
                        done ? "" : "bg-slate-200"
                      }`}
                      style={done ? { backgroundColor: store.primaryColor } : undefined}
                    />
                    <span
                      className={`text-[10px] sm:text-xs font-bold leading-tight ${
                        done ? "text-slate-900" : "text-slate-400"
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Detalhes da Solicitação & Orçamento */}
        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Seu Pedido
            </p>
            <p className="text-sm font-bold text-slate-900">
              {customOrder.quantity}x {customOrder.productName}
            </p>
            {customOrder.notes ? (
              <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">
                {customOrder.notes}
              </p>
            ) : (
              <p className="text-xs text-slate-400">Sem observações adicionais.</p>
            )}
          </div>

          <div className="rounded-xl bg-blue-50/50 border border-blue-200/70 p-4 space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Orçamento Oficial da Loja
            </p>
            {quotedPrice > 0 ? (
              <div className="space-y-1 text-xs text-slate-700">
                <div className="flex justify-between">
                  <span>Valor da encomenda:</span>
                  <strong className="text-slate-900">{formatCurrency(quotedPrice)}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Frete:</span>
                  <strong className="text-slate-900">
                    {shippingCost > 0 ? formatCurrency(shippingCost) : "Grátis / A combinar"}
                  </strong>
                </div>
                {customOrder.estimatedDelivery && (
                  <div className="flex justify-between">
                    <span>Prazo estimado:</span>
                    <strong className="text-slate-900">{customOrder.estimatedDelivery}</strong>
                  </div>
                )}
                {customOrder.sellerNotes && (
                  <p className="pt-2 mt-2 border-t border-blue-200/60 text-slate-700 whitespace-pre-wrap">
                    {customOrder.sellerNotes}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                Aguardando a loja enviar o valor oficial do orçamento. Assim que estiver pronto, o botão de pagamento seguro aparecerá aqui!
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Pedido Oficial já gerado (Pago ou PIX pendente) */}
      {customOrder.order && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-extrabold text-emerald-950 text-base">
                {customOrder.order.status === "PAID"
                  ? "Pagamento Confirmado com Segurança!"
                  : "Pagamento Gerado — Aguardando Confirmação"}
              </h2>
              <p className="text-xs text-emerald-800 mt-0.5">
                Pedido oficial <strong>#{customOrder.order.id.slice(-8).toUpperCase()}</strong> ·{" "}
                {formatCurrency(customOrder.order.total)} ({customOrder.order.paymentMethod || "PIX"})
              </p>
            </div>
          </div>
          <Link href={`/${store.slug}/pedido/${customOrder.order.id}`}>
            <Button className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white">
              <Receipt className="h-4 w-4" />
              {customOrder.order.status === "PAID"
                ? "Ver Recibo e Rastreio"
                : "Ver QR Code PIX / Status"}
            </Button>
          </Link>
        </div>
      )}

      {/* Checkout Seguro da Encomenda (quando orçada e ainda não paga) */}
      {canPay && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: store.primaryColor }}
            >
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Aprovar Orçamento e Pagar com Segurança
              </h2>
              <p className="text-xs text-slate-500">
                Pagamento oficial dentro da loja — gera comprovante, pedido registrado e garantia para você e para o vendedor.
              </p>
            </div>
          </div>

          {payStep === 1 ? (
            <form onSubmit={handleContinuePay} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <Label htmlFor="co-pay-name">Nome completo</Label>
                  <Input
                    id="co-pay-name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="co-pay-phone">WhatsApp / Telefone</Label>
                  <Input
                    id="co-pay-phone"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <p className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-slate-500" />
                  Endereço para Entrega (preenchido da sua conta)
                </p>
                <div className="grid grid-cols-2 gap-3.5">
                  <div className="col-span-2 sm:col-span-1">
                    <Label htmlFor="co-pay-cep">CEP</Label>
                    <div className="relative">
                      <Input
                        id="co-pay-cep"
                        value={cep}
                        onChange={(e) => {
                          const formatted = formatCepValue(e.target.value);
                          setCep(formatted);
                          const d = formatted.replace(/\D/g, "");
                          if (d.length === 8) fetchViaCep(d);
                        }}
                        maxLength={9}
                        placeholder="00000-000"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => fetchViaCep(cep.replace(/\D/g, ""))}
                        disabled={lookingUpCep}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <Search className={`h-4 w-4 ${lookingUpCep ? "animate-spin" : ""}`} />
                      </button>
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <Label htmlFor="co-pay-uf">Estado (UF)</Label>
                    <Input
                      id="co-pay-uf"
                      value={stateVal}
                      onChange={(e) => setStateVal(e.target.value.toUpperCase())}
                      maxLength={2}
                      required
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <Label htmlFor="co-pay-city">Cidade</Label>
                    <Input
                      id="co-pay-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <Label htmlFor="co-pay-nb">Bairro</Label>
                    <Input
                      id="co-pay-nb"
                      value={neighborhood}
                      onChange={(e) => setNeighborhood(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-span-2">
                    <Label htmlFor="co-pay-street">Rua / Avenida e Número</Label>
                    <Input
                      id="co-pay-street"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-span-2">
                    <Label htmlFor="co-pay-comp">Complemento (Opcional)</Label>
                    <Input
                      id="co-pay-comp"
                      value={complement}
                      onChange={(e) => setComplement(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <Label>Forma de Pagamento</Label>
                <div className="mt-2 grid sm:grid-cols-2 gap-3">
                  <label
                    className="flex items-center gap-2 cursor-pointer p-3 border rounded-xl hover:bg-slate-50 transition"
                    style={{
                      borderColor:
                        paymentMethod === "PIX" ? store.primaryColor : "#e2e8f0",
                    }}
                  >
                    <input
                      type="radio"
                      name="coPaymentMethod"
                      checked={paymentMethod === "PIX"}
                      onChange={() => setPaymentMethod("PIX")}
                      className="h-4 w-4"
                    />
                    <span className="font-semibold text-sm">PIX (Aprovação Imediata)</span>
                  </label>
                  <label
                    className="flex items-center gap-2 cursor-pointer p-3 border rounded-xl hover:bg-slate-50 transition"
                    style={{
                      borderColor:
                        paymentMethod === "CARD" ? store.primaryColor : "#e2e8f0",
                    }}
                  >
                    <input
                      type="radio"
                      name="coPaymentMethod"
                      checked={paymentMethod === "CARD"}
                      onChange={() => setPaymentMethod("CARD")}
                      className="h-4 w-4"
                    />
                    <span className="font-semibold text-sm">Cartão de Crédito</span>
                  </label>
                </div>
              </div>

              {error && (
                <p className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="h-12 w-full rounded-xl text-sm font-bold text-white shadow-md"
                style={{ backgroundColor: store.primaryColor }}
              >
                {loading
                  ? "Processando pagamento..."
                  : paymentMethod === "PIX"
                  ? `Aprovar e Pagar via PIX — ${formatCurrency(totalAmount)}`
                  : `Continuar para Cartão — ${formatCurrency(totalAmount)}`}
              </Button>
            </form>
          ) : (
            <div className="space-y-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPayStep(1)}
                disabled={loading}
              >
                Voltar
              </Button>
              {store.mpPublicKey ? (
                <Payment
                  initialization={{
                    amount: totalAmount,
                    payer: { email: customer.email },
                  }}
                  customization={{
                    paymentMethods: {
                      ticket: "all",
                      bankTransfer: "all",
                      creditCard: "all",
                      debitCard: "all",
                      mercadoPago: "all",
                    },
                    visual: {
                      hideFormTitle: true,
                      hidePaymentButton: false,
                    },
                  }}
                  onSubmit={(param) =>
                    executePayment({
                      isDirectPix: false,
                      formData: param.formData as unknown as Record<string, unknown>,
                    })
                  }
                />
              ) : (
                <div className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
                  A loja não configurou a chave pública do Mercado Pago.
                </div>
              )}
              {error && (
                <p className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  logoutCustomerAction,
  updateCustomerProfileAction,
} from "@/lib/actions/customer-auth";
import { createCustomOrderRequest } from "@/lib/actions/custom-orders";
import type { LoggedCustomerProfile } from "@/lib/customer-auth";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { formatCurrency, formatOrderStatus } from "@/lib/utils";
import {
  Package,
  MapPin,
  LogOut,
  CheckCircle2,
  AlertCircle,
  ShoppingBag,
  Truck,
  Sparkles,
  MessageCircle,
  Clock,
  ExternalLink,
} from "lucide-react";

interface CustomerOrderSummary {
  id: string;
  status: string;
  total: number;
  paymentMethod: string | null;
  trackingCode: string | null;
  createdAt: string;
  itemsCount: number;
  firstItemName: string | null;
}

interface CustomerCustomOrderSummary {
  id: string;
  productName: string;
  quantity: number;
  notes: string | null;
  status: string;
  quotedPrice: number | null;
  shippingCost: number | null;
  estimatedDelivery: string | null;
  orderId: string | null;
  createdAt: string;
}

const CUSTOM_ORDER_STATUS: Record<string, { label: string; className: string; step: number }> = {
  NEW: { label: "Aguardando Orçamento", className: "bg-blue-50 text-blue-700 border-blue-200", step: 1 },
  QUOTED: { label: "Orçamento Pronto — Pagar", className: "bg-purple-100 text-purple-800 border-purple-300", step: 2 },
  PAID: { label: "Paga ✓", className: "bg-emerald-100 text-emerald-800 border-emerald-300", step: 3 },
  IN_PROGRESS: { label: "Em Produção", className: "bg-amber-50 text-amber-700 border-amber-200", step: 4 },
  COMPLETED: { label: "Concluída", className: "bg-emerald-50 text-emerald-700 border-emerald-200", step: 5 },
  CANCELED: { label: "Cancelada", className: "bg-slate-100 text-slate-600 border-slate-200", step: 0 },
};

export function CustomerAccountClient({
  storeSlug,
  primaryColor,
  enableCustomOrders = false,
  customer,
  orders,
  customOrders = [],
}: {
  storeSlug: string;
  primaryColor: string;
  enableCustomOrders?: boolean;
  customer: LoggedCustomerProfile;
  orders: CustomerOrderSummary[];
  customOrders?: CustomerCustomOrderSummary[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"orders" | "custom_orders" | "profile">("orders");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Estado do formulário de perfil
  const [zipCode, setZipCode] = useState(customer.zipCode || "");
  const [stateVal, setStateVal] = useState(customer.state || "");
  const [city, setCity] = useState(customer.city || "");
  const [neighborhood, setNeighborhood] = useState(customer.neighborhood || "");
  const [street, setStreet] = useState(customer.street || "");

  // Estado do formulário de Encomenda Específica
  const [coItem, setCoItem] = useState("");
  const [coQty, setCoQty] = useState(1);
  const [coPhone, setCoPhone] = useState(customer.phone || "");
  const [coNotes, setCoNotes] = useState("");
  const [coLoading, setCoLoading] = useState(false);
  const [coFeedback, setCoFeedback] = useState<{
    type: "success" | "error";
    text: string;
    whatsappUrl?: string | null;
    requestId?: string | null;
  } | null>(null);

  async function handleZipChange(raw: string) {
    let val = raw.replace(/\D/g, "");
    if (val.length > 5) val = `${val.slice(0, 5)}-${val.slice(5, 8)}`;
    setZipCode(val);

    const digits = val.replace(/\D/g, "");
    if (digits.length === 8) {
      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
        if (res.ok) {
          const data = await res.json();
          if (!data.erro) {
            if (data.uf) setStateVal(data.uf);
            if (data.localidade) setCity(data.localidade);
            if (data.bairro) setNeighborhood(data.bairro);
            if (data.logradouro && !street) setStreet(data.logradouro);
          }
        }
      } catch {
        // silencioso
      }
    }
  }

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const fd = new FormData(e.currentTarget);
    const res = await updateCustomerProfileAction(storeSlug, fd);
    setSaving(false);
    if (res.error) {
      setFeedback({ type: "error", text: res.error });
    } else {
      setFeedback({
        type: "success",
        text: "Dados e endereço salvos! Eles já aparecerão preenchidos nas suas próximas compras.",
      });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("vepix-customer-auth-changed"));
      }
      router.refresh();
    }
  }

  async function handleCreateCustomOrder(e: React.FormEvent) {
    e.preventDefault();
    setCoLoading(true);
    setCoFeedback(null);

    const res = await createCustomOrderRequest(storeSlug, {
      productName: coItem,
      customerName: customer.name,
      customerPhone: coPhone,
      quantity: coQty,
      notes: coNotes,
    });

    setCoLoading(false);

    if (res.error) {
      setCoFeedback({ type: "error", text: res.error });
      return;
    }

    setCoItem("");
    setCoQty(1);
    setCoNotes("");
    setCoFeedback({
      type: "success",
      text: "Encomenda registrada! Alinhe os detalhes no WhatsApp e assim que o lojista enviar o orçamento oficial você poderá pagar com segurança aqui na sua conta.",
      whatsappUrl: res.whatsappUrl,
      requestId: res.requestId,
    });
    router.refresh();

    if (res.whatsappUrl) {
      window.open(res.whatsappUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function handleLogout() {
    await logoutCustomerAction(storeSlug);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("vepix-customer-auth-changed"));
    }
    router.push(`/${storeSlug}`);
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      {/* Cabeçalho da Conta */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Minha Conta</p>
          <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">{customer.name}</h1>
          <p className="text-sm text-slate-500">{customer.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {enableCustomOrders && (
            <Button
              type="button"
              size="sm"
              onClick={() => setTab("custom_orders")}
              className="gap-1.5 bg-amber-500 hover:bg-amber-600 text-white"
            >
              <Sparkles className="h-4 w-4" />
              Encomendar Algo Específico
            </Button>
          )}
          <Link href={`/${storeSlug}`}>
            <Button variant="outline" size="sm" className="gap-1.5">
              <ShoppingBag className="h-4 w-4" />
              Continuar Comprando
            </Button>
          </Link>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleLogout}
            className="gap-1.5 text-red-600 hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </Button>
        </div>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            tab === "orders"
              ? "text-white shadow-sm"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
          style={tab === "orders" ? { backgroundColor: primaryColor } : undefined}
        >
          <Package className="h-4 w-4" />
          Meus Pedidos ({orders.length})
        </button>

        {enableCustomOrders && (
          <button
            type="button"
            onClick={() => setTab("custom_orders")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === "custom_orders"
                ? "text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
            style={tab === "custom_orders" ? { backgroundColor: primaryColor } : undefined}
          >
            <Sparkles className="h-4 w-4" />
            Encomendas ({customOrders.length})
          </button>
        )}

        <button
          type="button"
          onClick={() => setTab("profile")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            tab === "profile"
              ? "text-white shadow-sm"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
          style={tab === "profile" ? { backgroundColor: primaryColor } : undefined}
        >
          <MapPin className="h-4 w-4" />
          Meus Dados & Endereço
        </button>
      </div>

      {tab === "orders" ? (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
              <Package className="mx-auto h-12 w-12 text-slate-300 mb-3" />
              <p className="font-bold text-slate-700">Você ainda não fez nenhum pedido aqui</p>
              <Link href={`/${storeSlug}`}>
                <Button className="mt-4 text-white" style={{ backgroundColor: primaryColor }}>
                  Explorar produtos
                </Button>
              </Link>
            </div>
          ) : (
            orders.map((order) => (
              <Link
                key={order.id}
                href={`/${storeSlug}/pedido/${order.id}`}
                className="block rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm hover:border-slate-300 hover:shadow-md transition"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">
                        Pedido #{order.id.slice(-8).toUpperCase()}
                      </span>
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                        {formatOrderStatus(order.status)}
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(order.createdAt).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-900 text-sm">
                      {order.firstItemName || "Itens do pedido"}
                      {order.itemsCount > 1 ? ` e mais ${order.itemsCount - 1} item(ns)` : ""}
                    </p>
                    {order.trackingCode && order.status === "SHIPPED" && (
                      <p className="text-xs text-blue-700 flex items-center gap-1 font-medium">
                        <Truck className="h-3.5 w-3.5" />
                        Rastreio: {order.trackingCode}
                      </p>
                    )}
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-lg font-extrabold text-slate-900">
                      {formatCurrency(order.total)}
                    </p>
                    <span className="text-xs font-semibold text-blue-600">Ver detalhes &rarr;</span>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      ) : tab === "custom_orders" && enableCustomOrders ? (
        <div className="space-y-6">
          {/* Formulário de Encomenda Específica direto na Dash do Cliente */}
          <form
            onSubmit={handleCreateCustomOrder}
            className="rounded-2xl border border-amber-200 bg-white p-5 sm:p-6 shadow-sm space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                  Solicitar Encomenda Específica
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Precisa de algo personalizado ou fora do catálogo? Descreva abaixo e enviaremos sua solicitação diretamente para o WhatsApp de encomendas da loja.
                </p>
              </div>
              <Link
                href={`/${storeSlug}/encomendas`}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800 shrink-0"
              >
                Ver página de Encomendas
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>

            {coFeedback && (
              <div
                className={`rounded-xl border p-3.5 text-xs font-medium space-y-2.5 ${
                  coFeedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-800"
                }`}
              >
                <div className="flex items-center gap-2">
                  {coFeedback.type === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{coFeedback.text}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {coFeedback.requestId && (
                    <Link
                      href={`/${storeSlug}/encomenda/${coFeedback.requestId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-90"
                      style={{ backgroundColor: primaryColor }}
                    >
                      Acompanhar esta Encomenda &rarr;
                    </Link>
                  )}
                  {coFeedback.whatsappUrl && (
                    <a
                      href={coFeedback.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#25d366] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1fb857] transition"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Alinhar no WhatsApp
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <Label htmlFor="acct-co-item">O que você deseja encomendar?</Label>
                <Input
                  id="acct-co-item"
                  value={coItem}
                  onChange={(e) => setCoItem(e.target.value)}
                  required
                  placeholder="Ex: Peça 3D personalizada, Bolo 2kg, Kit lembrancinhas..."
                />
              </div>
              <div>
                <Label htmlFor="acct-co-qty">Quantidade</Label>
                <Input
                  id="acct-co-qty"
                  type="number"
                  min={1}
                  value={coQty}
                  onChange={(e) => setCoQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="acct-co-phone">Seu WhatsApp para retorno</Label>
              <Input
                id="acct-co-phone"
                value={coPhone}
                onChange={(e) => setCoPhone(e.target.value)}
                required
                placeholder="(00) 90000-0000"
              />
            </div>

            <div>
              <Label htmlFor="acct-co-notes">Detalhes, medidas, cores ou data desejada</Label>
              <Textarea
                id="acct-co-notes"
                value={coNotes}
                onChange={(e) => setCoNotes(e.target.value)}
                placeholder="Descreva todos os detalhes importantes para a loja preparar o seu orçamento/encomenda..."
                className="min-h-[90px]"
              />
            </div>

            <Button
              type="submit"
              disabled={coLoading}
              className="h-11 gap-2 rounded-xl text-sm font-bold text-white shadow-sm"
              style={{ backgroundColor: "#25d366" }}
            >
              <MessageCircle className="h-4 w-4" />
              {coLoading ? "Enviando encomenda..." : "Enviar Encomenda pelo WhatsApp"}
            </Button>
          </form>

          {/* Histórico de Encomendas do Cliente */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              Minhas Encomendas ({customOrders.length})
            </h3>
            {customOrders.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                Você ainda não enviou nenhuma solicitação de encomenda. Use o formulário acima para pedir algo sob medida!
              </div>
            ) : (
              customOrders.map((req) => {
                const badge = CUSTOM_ORDER_STATUS[req.status] ?? CUSTOM_ORDER_STATUS.NEW;
                const totalQuote =
                  req.quotedPrice !== null
                    ? req.quotedPrice + (req.shippingCost ?? 0)
                    : null;

                return (
                  <Link
                    key={req.id}
                    href={`/${storeSlug}/encomenda/${req.id}`}
                    className="block rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm hover:border-slate-300 hover:shadow-md transition space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-slate-400">
                          #{req.id.slice(-6).toUpperCase()}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="h-3 w-3" />
                        {new Date(req.createdAt).toLocaleDateString("pt-BR")}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 text-sm">
                          {req.quantity}x {req.productName}
                        </p>
                        {req.estimatedDelivery && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            Prazo estimado: <strong>{req.estimatedDelivery}</strong>
                          </p>
                        )}
                      </div>
                      <div className="text-left sm:text-right">
                        {totalQuote !== null && (
                          <p className="text-base font-extrabold" style={{ color: primaryColor }}>
                            {formatCurrency(totalQuote)}
                          </p>
                        )}
                        <span className="text-xs font-bold text-blue-600">
                          {req.status === "QUOTED"
                            ? "Aprovar e pagar agora →"
                            : "Acompanhar detalhes →"}
                        </span>
                      </div>
                    </div>

                    {/* Mini barra de etapas */}
                    {badge.step > 0 && (
                      <div className="grid grid-cols-5 gap-1 pt-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div
                            key={n}
                            className={`h-1.5 rounded-full ${
                              n <= badge.step ? "" : "bg-slate-200"
                            }`}
                            style={
                              n <= badge.step ? { backgroundColor: primaryColor } : undefined
                            }
                          />
                        ))}
                      </div>
                    )}

                    {req.notes && (
                      <p className="rounded-lg bg-slate-50 border border-slate-100 p-2.5 text-xs text-slate-600 line-clamp-2 whitespace-pre-wrap">
                        {req.notes}
                      </p>
                    )}
                  </Link>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">Dados Pessoais e Endereço Salvo</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Estes dados são preenchidos automaticamente sempre que você for finalizar uma compra.
            </p>
          </div>

          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
                feedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="prof-name">Nome completo</Label>
              <Input id="prof-name" name="name" defaultValue={customer.name} required />
            </div>
            <div>
              <Label htmlFor="prof-phone">WhatsApp / Telefone</Label>
              <Input
                id="prof-phone"
                name="phone"
                defaultValue={customer.phone || ""}
                placeholder="(00) 90000-0000"
              />
            </div>
            <div>
              <Label htmlFor="prof-doc">CPF (Opcional)</Label>
              <Input
                id="prof-doc"
                name="document"
                defaultValue={customer.document || ""}
                placeholder="000.000.000-00"
              />
            </div>
            <div>
              <Label htmlFor="prof-zip">CEP</Label>
              <Input
                id="prof-zip"
                name="zipCode"
                value={zipCode}
                onChange={(e) => handleZipChange(e.target.value)}
                maxLength={9}
                placeholder="00000-000"
              />
            </div>
            <div>
              <Label htmlFor="prof-state">Estado (UF)</Label>
              <Input
                id="prof-state"
                name="state"
                value={stateVal}
                onChange={(e) => setStateVal(e.target.value)}
                placeholder="Ex: SP"
              />
            </div>
            <div>
              <Label htmlFor="prof-city">Cidade</Label>
              <Input
                id="prof-city"
                name="city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="prof-neighborhood">Bairro</Label>
              <Input
                id="prof-neighborhood"
                name="neighborhood"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="prof-street">Rua / Avenida e Número</Label>
              <Input
                id="prof-street"
                name="street"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Ex: Rua das Flores, 123"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="prof-comp">Complemento (Opcional)</Label>
              <Input
                id="prof-comp"
                name="complement"
                defaultValue={customer.complement || ""}
                placeholder="Ex: Apto 42, Bloco B"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={saving}
            className="text-white"
            style={{ backgroundColor: primaryColor }}
          >
            {saving ? "Salvando..." : "Salvar Meus Dados"}
          </Button>
        </form>
      )}
    </main>
  );
}

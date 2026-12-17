"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  logoutCustomerAction,
  updateCustomerProfileAction,
} from "@/lib/actions/customer-auth";
import type { LoggedCustomerProfile } from "@/lib/customer-auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { formatCurrency, formatOrderStatus } from "@/lib/utils";
import {
  Package,
  MapPin,
  LogOut,
  CheckCircle2,
  AlertCircle,
  ShoppingBag,
  Truck,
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

export function CustomerAccountClient({
  storeSlug,
  primaryColor,
  customer,
  orders,
}: {
  storeSlug: string;
  primaryColor: string;
  customer: LoggedCustomerProfile;
  orders: CustomerOrderSummary[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"orders" | "profile">("orders");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [zipCode, setZipCode] = useState(customer.zipCode || "");
  const [stateVal, setStateVal] = useState(customer.state || "");
  const [city, setCity] = useState(customer.city || "");
  const [neighborhood, setNeighborhood] = useState(customer.neighborhood || "");
  const [street, setStreet] = useState(customer.street || "");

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
      <div className="flex gap-2">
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
                <Button className="mt-4" style={{ backgroundColor: primaryColor }}>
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

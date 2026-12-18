"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StoreHeader } from "@/components/store/header";
import { CartProvider, useCart } from "@/components/store/cart-context";
import { CustomerAuthCard } from "@/components/store/customer-auth-card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { formatCurrency } from "@/lib/utils";
import { processPayment } from "@/lib/actions/payments";
import { logoutCustomerAction } from "@/lib/actions/customer-auth";
import type { LoggedCustomerProfile } from "@/lib/customer-auth";
import { FreeShippingProgress } from "@/components/store/free-shipping-progress";
import { initMercadoPago, Payment } from "@mercadopago/sdk-react";
import { CouponInput } from "@/components/store/coupon-input";
import { CheckCircle2, LogOut, Search, UserCheck } from "lucide-react";

function formatCepValue(raw?: string | null): string {
  const digits = (raw || "").replace(/\D/g, "").slice(0, 8);
  if (digits.length > 5) {
    return `${digits.slice(0, 5)}-${digits.slice(5, 8)}`;
  }
  return digits;
}

interface CheckoutStoreInfo {
  id: string;
  name: string;
  slug: string;
  primaryColor: string;
  secondaryColor?: string;
  logoUrl?: string | null;
  enableCustomOrders?: boolean;
  settings?: {
    pixKey?: string | null;
    mpPublicKey?: string | null;
    contactEmail?: string | null;
    contactPhone?: string | null;
    freeShippingMinAmount?: number | null;
  } | null;
}

function CheckoutForm({
  slug,
  store,
  initialCustomer,
}: {
  slug: string;
  pixKey?: string | null;
  store: CheckoutStoreInfo;
  initialCustomer: LoggedCustomerProfile | null;
}) {
  const { items, total, appliedCoupon } = useCart();
  const router = useRouter();
  const [customer, setCustomer] = useState<LoggedCustomerProfile | null>(initialCustomer);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Dados preenchidos automaticamente da conta do cliente
  const [customerName, setCustomerName] = useState(initialCustomer?.name ?? "");
  const [customerEmail, setCustomerEmail] = useState(initialCustomer?.email ?? "");
  const [customerPhone, setCustomerPhone] = useState(initialCustomer?.phone ?? "");
  const [cep, setCep] = useState(formatCepValue(initialCustomer?.zipCode));
  const [stateVal, setStateVal] = useState(initialCustomer?.state ?? "");
  const [city, setCity] = useState(initialCustomer?.city ?? "");
  const [neighborhood, setNeighborhood] = useState(initialCustomer?.neighborhood ?? "");
  const [street, setStreet] = useState(initialCustomer?.street ?? "");
  const [complement, setComplement] = useState(initialCustomer?.complement ?? "");

  const initialHasValidCep = (initialCustomer?.zipCode || "").replace(/\D/g, "").length === 8;
  const [shippingResult, setShippingResult] = useState<{ pac: number; sedex: number } | null>(
    () => (initialHasValidCep ? { pac: 25.9, sedex: 45.5 } : null)
  );
  const [selectedShipping, setSelectedShipping] = useState<{
    method: string;
    cost: number;
  } | null>(() => (initialHasValidCep ? { method: "PAC", cost: 25.9 } : null));
  const [isCalculating, setIsCalculating] = useState(false);
  const [lookingUpCep, setLookingUpCep] = useState(false);

  const [step, setStep] = useState<1 | 2>(1);
  const [orderData, setOrderData] = useState<Record<string, unknown> | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"PIX" | "CARD">("PIX");

  useEffect(() => {
    if (store?.settings?.mpPublicKey) {
      initMercadoPago(store.settings.mpPublicKey, { locale: "pt-BR" });
    }
  }, [store]);

  const allItemsFreeShipping = items.length > 0 && items.every((i) => i.freeShipping);
  const storeFreeShippingMin = store?.settings?.freeShippingMinAmount
    ? Number(store.settings.freeShippingMinAmount)
    : null;
  const qualifiesForStoreFreeShipping =
    storeFreeShippingMin !== null && total >= storeFreeShippingMin;
  const isFreeShipping = allItemsFreeShipping || qualifiesForStoreFreeShipping;

  let discountAmount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.discountType === "PERCENTAGE") {
      discountAmount = (total * appliedCoupon.discountValue) / 100;
    } else {
      discountAmount = appliedCoupon.discountValue;
    }
  }

  const finalTotal = Math.max(
    0,
    total + (isFreeShipping || !selectedShipping ? 0 : selectedShipping.cost) - discountAmount
  );

  function applyCustomerProfile(c: LoggedCustomerProfile) {
    setCustomer(c);
    setCustomerName(c.name || "");
    setCustomerEmail(c.email || "");
    setCustomerPhone(c.phone || "");
    const formatted = formatCepValue(c.zipCode);
    setCep(formatted);
    setStateVal(c.state || "");
    setCity(c.city || "");
    setNeighborhood(c.neighborhood || "");
    setStreet(c.street || "");
    setComplement(c.complement || "");
    setError("");

    if ((c.zipCode || "").replace(/\D/g, "").length === 8) {
      setShippingResult({ pac: 25.9, sedex: 45.5 });
      setSelectedShipping({ method: "PAC", cost: 25.9 });
    }
  }

  async function handleSwitchAccount() {
    await logoutCustomerAction(slug);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("vepix-customer-auth-changed"));
    }
    setCustomer(null);
    setStep(1);
    setError("");
    router.refresh();
  }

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
      // Usuário pode digitar o endereço manualmente se ViaCEP falhar
    } finally {
      setLookingUpCep(false);
    }
  }

  function handleCepChange(e: React.ChangeEvent<HTMLInputElement>) {
    const formatted = formatCepValue(e.target.value);
    setCep(formatted);

    const digits = formatted.replace(/\D/g, "");
    if (digits.length === 8) {
      fetchViaCep(digits);

      if (!isFreeShipping) {
        setIsCalculating(true);
        setTimeout(() => {
          setShippingResult({
            pac: 25.9,
            sedex: 45.5,
          });
          setSelectedShipping({ method: "PAC", cost: 25.9 });
          setIsCalculating(false);
        }, 500);
      }
    }
  }

  function handleContinueToPayment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!items.length || !customer) return;
    if (!isFreeShipping && !selectedShipping) {
      setError("Por favor, selecione uma opção de frete.");
      return;
    }

    const formattedFullAddress = [
      street.trim(),
      complement.trim(),
      neighborhood.trim(),
      city.trim() && stateVal.trim() ? `${city.trim()} - ${stateVal.trim().toUpperCase()}` : city.trim(),
    ]
      .filter(Boolean)
      .join(", ");

    const data = {
      customerName: customerName.trim(),
      customerEmail: customer.email,
      customerPhone: customerPhone.trim(),
      shippingZipCode: cep.trim(),
      shippingState: stateVal.trim().toUpperCase(),
      shippingCity: city.trim(),
      shippingNeighborhood: neighborhood.trim(),
      shippingStreet: street.trim(),
      shippingComplement: complement.trim(),
      shippingAddress: formattedFullAddress,
      cart: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      shippingCost: isFreeShipping || !selectedShipping ? 0 : selectedShipping.cost,
      shippingMethod: isFreeShipping || !selectedShipping ? "" : selectedShipping.method,
      paymentMethod,
      couponId: appliedCoupon?.id,
      discountAmount,
    };

    setOrderData(data);

    if (paymentMethod === "PIX") {
      handlePaymentSubmit({ isDirectPix: true }, data);
    } else {
      setStep(2);
    }
  }

  async function handlePaymentSubmit(
    param: { isDirectPix?: boolean; formData?: unknown; additionalData?: unknown },
    overrideOrderData?: Record<string, unknown>
  ) {
    setLoading(true);
    setError("");

    const currentOrderData = overrideOrderData || orderData;

    const plainParam = JSON.parse(
      JSON.stringify({
        isDirectPix: param.isDirectPix,
        formData: param.formData,
        additionalData: param.additionalData,
      })
    );

    const result = await processPayment(slug, plainParam, currentOrderData);

    if (result.error) {
      if ("code" in result && result.code === "AUTH_REQUIRED") {
        setCustomer(null);
        setStep(1);
      }
      setError(result.error);
      setLoading(false);
      return;
    }

    router.push(`/${slug}/pedido/${result.orderId}`);
  }

  if (!items.length) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="text-slate-500">Carrinho vazio.</p>
        <Link href={`/${slug}`}>
          <Button className="mt-4">Voltar à loja</Button>
        </Link>
      </div>
    );
  }

  const hasSavedAddress = Boolean(customer?.zipCode && customer?.street);

  return (
    <div className="mx-auto grid max-w-6xl gap-6 sm:gap-8 px-4 py-8 sm:py-10 lg:grid-cols-2 items-start">
      {!customer ? (
        <CustomerAuthCard
          storeSlug={slug}
          storeName={store.name}
          primaryColor={store.primaryColor}
          checkoutReason
          onAuthenticated={applyCustomerProfile}
        />
      ) : step === 1 ? (
        <form
          onSubmit={handleContinueToPayment}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm"
        >
          {/* Barra da Conta Logada */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <UserCheck
                className="h-4 w-4 shrink-0"
                style={{ color: store.primaryColor }}
              />
              <div className="truncate">
                <span className="text-slate-500">Comprando como </span>
                <strong className="text-slate-900">{customer.name}</strong>
                <span className="hidden sm:inline text-slate-400"> ({customer.email})</span>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                href={`/${slug}/conta`}
                className="font-semibold text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline"
              >
                Minha conta
              </Link>
              <button
                type="button"
                onClick={handleSwitchAccount}
                className="inline-flex items-center gap-1 font-semibold text-red-600 hover:text-red-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Finalizar compra</h1>
            {hasSavedAddress && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Dados salvos preenchidos
              </span>
            )}
          </div>

          <div>
            <Label htmlFor="customerName">Nome completo</Label>
            <Input
              id="customerName"
              name="customerName"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="customerEmail">E-mail da conta</Label>
            <Input
              id="customerEmail"
              name="customerEmail"
              type="email"
              value={customerEmail}
              readOnly
              className="bg-slate-50 text-slate-600 cursor-not-allowed"
              required
            />
          </div>
          <div>
            <Label htmlFor="customerPhone">WhatsApp / Telefone</Label>
            <Input
              id="customerPhone"
              name="customerPhone"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="(00) 90000-0000"
              required
            />
          </div>

          <hr className="my-5 border-slate-200" />

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Endereço de Entrega</h2>
            <span className="text-[11px] text-slate-400">
              Salvo automaticamente para próximas compras
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="shippingZipCode">CEP</Label>
              <div className="relative">
                <Input
                  id="shippingZipCode"
                  name="shippingZipCode"
                  placeholder="00000-000"
                  value={cep}
                  onChange={handleCepChange}
                  maxLength={9}
                  required
                />
                <button
                  type="button"
                  onClick={() => fetchViaCep(cep.replace(/\D/g, ""))}
                  disabled={lookingUpCep}
                  title="Buscar endereço pelo CEP"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <Search className={`h-4 w-4 ${lookingUpCep ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="shippingState">Estado (UF)</Label>
              <Input
                id="shippingState"
                name="shippingState"
                placeholder="Ex: SP"
                maxLength={2}
                value={stateVal}
                onChange={(e) => setStateVal(e.target.value.toUpperCase())}
                required
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="shippingCity">Cidade</Label>
              <Input
                id="shippingCity"
                name="shippingCity"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="shippingNeighborhood">Bairro</Label>
              <Input
                id="shippingNeighborhood"
                name="shippingNeighborhood"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                required
              />
            </div>
            <div className="col-span-2">
              <Label htmlFor="shippingAddress">Rua / Avenida e Número</Label>
              <Input
                id="shippingAddress"
                name="shippingAddress"
                placeholder="Ex: Rua das Flores, 123"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                required
              />
            </div>
            <div className="col-span-2">
              <Label htmlFor="shippingComplement">Complemento (Opcional)</Label>
              <Input
                id="shippingComplement"
                name="shippingComplement"
                placeholder="Ex: Apto 42, Bloco B"
                value={complement}
                onChange={(e) => setComplement(e.target.value)}
              />
            </div>
          </div>

          {isFreeShipping ? (
            <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 flex items-center gap-2">
              <span className="font-bold">Frete Grátis</span> — Prazo estimado: 7 a 10 dias úteis.
            </div>
          ) : shippingResult ? (
            <div className="mt-2 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-800">Opções de Entrega</h3>
              <label
                className="flex items-center justify-between p-3 border rounded-lg cursor-pointer hover:bg-slate-50 transition-colors"
                style={{
                  borderColor:
                    selectedShipping?.method === "PAC"
                      ? store.primaryColor || "#ee4d2d"
                      : "#e2e8f0",
                }}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="shippingMethodForm"
                    value="PAC"
                    checked={selectedShipping?.method === "PAC"}
                    onChange={() => setSelectedShipping({ method: "PAC", cost: shippingResult.pac })}
                    className="h-4 w-4"
                  />
                  <div>
                    <p className="font-semibold text-sm">PAC</p>
                    <p className="text-xs text-slate-500">5 a 7 dias úteis</p>
                  </div>
                </div>
                <span className="font-bold">{formatCurrency(shippingResult.pac)}</span>
              </label>
              <label
                className="flex items-center justify-between p-3 border rounded-lg cursor-pointer hover:bg-slate-50 transition-colors"
                style={{
                  borderColor:
                    selectedShipping?.method === "Sedex"
                      ? store.primaryColor || "#ee4d2d"
                      : "#e2e8f0",
                }}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="shippingMethodForm"
                    value="Sedex"
                    checked={selectedShipping?.method === "Sedex"}
                    onChange={() =>
                      setSelectedShipping({ method: "Sedex", cost: shippingResult.sedex })
                    }
                    className="h-4 w-4"
                  />
                  <div>
                    <p className="font-semibold text-sm">Sedex</p>
                    <p className="text-xs text-slate-500">2 a 3 dias úteis</p>
                  </div>
                </div>
                <span className="font-bold">{formatCurrency(shippingResult.sedex)}</span>
              </label>
            </div>
          ) : isCalculating ? (
            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500 animate-pulse">
              Calculando frete...
            </div>
          ) : (
            <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
              Digite seu CEP completo para calcular o frete.
            </div>
          )}

          <hr className="my-5 border-slate-200" />

          <div>
            <Label>Método de pagamento</Label>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className="flex items-center gap-2 cursor-pointer p-3 border rounded-lg hover:bg-slate-50 transition-colors"
                style={{
                  borderColor:
                    paymentMethod === "PIX" ? store.primaryColor || "#ee4d2d" : "#e2e8f0",
                }}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="PIX"
                  checked={paymentMethod === "PIX"}
                  onChange={() => setPaymentMethod("PIX")}
                  className="h-4 w-4"
                />
                <span className="font-semibold text-sm">PIX (Aprovação Imediata)</span>
              </label>
              <label
                className="flex items-center gap-2 cursor-pointer p-3 border rounded-lg hover:bg-slate-50 transition-colors"
                style={{
                  borderColor:
                    paymentMethod === "CARD" ? store.primaryColor || "#ee4d2d" : "#e2e8f0",
                }}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="CARD"
                  checked={paymentMethod === "CARD"}
                  onChange={() => setPaymentMethod("CARD")}
                  className="h-4 w-4"
                />
                <span className="font-semibold text-sm">Cartão de Crédito</span>
              </label>
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-600 font-semibold bg-red-50 p-3 rounded-md">{error}</p>
          )}
          <Button
            type="submit"
            className="h-12 w-full rounded-xl text-sm font-bold text-white shadow-md"
            style={{ backgroundColor: store.primaryColor }}
            disabled={loading || (!isFreeShipping && !selectedShipping)}
          >
            {loading
              ? "Processando..."
              : paymentMethod === "PIX"
              ? `Confirmar Pagamento PIX — ${formatCurrency(finalTotal)}`
              : "Continuar para Cartão"}
          </Button>
        </form>
      ) : (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4 mb-4">
            <Button variant="outline" size="sm" onClick={() => setStep(1)} disabled={loading}>
              Voltar
            </Button>
            <h1 className="text-2xl font-bold">Pagamento</h1>
          </div>

          {store?.settings?.mpPublicKey ? (
            <Payment
              initialization={{
                amount: finalTotal,
                payer: {
                  email: customer.email,
                },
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
              onSubmit={(param) => handlePaymentSubmit(param)}
            />
          ) : (
            <div className="p-4 bg-red-50 text-red-600 rounded-lg">
              A loja não configurou a chave pública do Mercado Pago.
            </div>
          )}
          {error && (
            <p className="text-sm text-red-600 font-semibold bg-red-50 p-3 rounded-md">{error}</p>
          )}
          {loading && (
            <p className="text-sm text-slate-500 text-center animate-pulse">
              Processando pagamento, aguarde...
            </p>
          )}
        </div>
      )}

      {/* Resumo do Pedido (sempre visível mesmo durante o login) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm lg:sticky lg:top-24">
        <h2 className="text-lg font-semibold text-slate-900">Resumo do Pedido</h2>
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <div key={item.productId} className="flex items-center justify-between text-sm gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 overflow-hidden rounded bg-slate-100 flex-shrink-0">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[8px] text-slate-400">
                      Sem img
                    </div>
                  )}
                </div>
                <span className="truncate">
                  {item.name} <strong className="text-slate-600">x{item.quantity}</strong>
                </span>
              </div>
              <span className="font-medium text-slate-900 shrink-0">
                {formatCurrency(item.price * item.quantity)}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 border-t border-slate-100 pt-4 space-y-2 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>{formatCurrency(total)}</span>
          </div>
          <div className="flex justify-between text-slate-600 font-medium">
            <span>Frete</span>
            {isFreeShipping ? (
              <span className="text-emerald-600 font-bold">Grátis</span>
            ) : (
              <span>{selectedShipping ? formatCurrency(selectedShipping.cost) : "A calcular"}</span>
            )}
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-emerald-600 font-medium">
              <span>Desconto</span>
              <span>-{formatCurrency(discountAmount)}</span>
            </div>
          )}
        </div>
        <div className="mt-4 flex justify-between border-t pt-4 text-lg font-bold">
          <span>Total</span>
          <span style={{ color: store.primaryColor }}>{formatCurrency(finalTotal)}</span>
        </div>
        <CouponInput storeSlug={slug} />
        <div className="mt-4">
          <FreeShippingProgress minAmount={store?.settings?.freeShippingMinAmount} />
        </div>
      </div>
    </div>
  );
}

export function StoreCheckoutPage({
  slug,
  store,
  pixKey,
  initialCustomer,
}: {
  slug: string;
  store: CheckoutStoreInfo;
  pixKey?: string | null;
  initialCustomer: LoggedCustomerProfile | null;
}) {
  return (
    <CartProvider storeSlug={slug}>
      <div className="min-h-screen bg-slate-50">
        <StoreHeader store={store} hasCustomOrders={Boolean(store.enableCustomOrders)} />
        <CheckoutForm
          slug={slug}
          pixKey={pixKey}
          store={store}
          initialCustomer={initialCustomer}
        />
      </div>
    </CartProvider>
  );
}

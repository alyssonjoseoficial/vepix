"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { loginCustomerAction, registerCustomerAction } from "@/lib/actions/customer-auth";
import type { LoggedCustomerProfile } from "@/lib/customer-auth";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Lock, UserPlus, LogIn, ShieldCheck } from "lucide-react";

export function CustomerAuthCard({
  storeSlug,
  storeName,
  primaryColor = "#2563eb",
  redirectTo,
  onAuthenticated,
  checkoutReason = false,
}: {
  storeSlug: string;
  storeName: string;
  primaryColor?: string;
  redirectTo?: string;
  onAuthenticated?: (customer: LoggedCustomerProfile) => void;
  checkoutReason?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    const res =
      mode === "login"
        ? await loginCustomerAction(storeSlug, formData)
        : await registerCustomerAction(storeSlug, formData);

    setLoading(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("vepix-customer-auth-changed"));
    }

    if (onAuthenticated && res.customer) {
      onAuthenticated(res.customer);
      router.refresh();
      return;
    }

    router.push(redirectTo || `/${storeSlug}/conta`);
    router.refresh();
  }

  return (
    <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
      <div className="text-center mb-6">
        <div
          className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm"
          style={{ backgroundColor: primaryColor }}
        >
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
          {checkoutReason
            ? "Entre ou crie sua conta para finalizar"
            : `Sua conta em ${storeName}`}
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-500">
          {checkoutReason
            ? "Para sua segurança, faça login ou cadastre-se em segundos. Seus dados e endereço ficam salvos para as próximas compras!"
            : "Acompanhe seus pedidos e compre mais rápido com seus dados salvos."}
        </p>
      </div>

      {/* Tabs Entrar / Criar Conta */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 mb-6">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs sm:text-sm font-bold transition ${
            mode === "login"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <LogIn className="h-4 w-4" />
          Já tenho conta
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs sm:text-sm font-bold transition ${
            mode === "register"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <UserPlus className="h-4 w-4" />
          Criar conta grátis
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "register" && (
          <>
            <div>
              <Label htmlFor="cust-name">Nome completo</Label>
              <Input
                id="cust-name"
                name="name"
                required
                placeholder="Seu nome completo"
                autoComplete="name"
              />
            </div>
            <div>
              <Label htmlFor="cust-phone">WhatsApp / Telefone</Label>
              <Input
                id="cust-phone"
                name="phone"
                required
                placeholder="(00) 90000-0000"
                autoComplete="tel"
              />
            </div>
          </>
        )}

        <div>
          <Label htmlFor="cust-email">E-mail</Label>
          <Input
            id="cust-email"
            name="email"
            type="email"
            required
            placeholder="seu@email.com"
            autoComplete="email"
          />
        </div>

        <div>
          <Label htmlFor="cust-password">Senha</Label>
          <Input
            id="cust-password"
            name="password"
            type="password"
            minLength={6}
            required
            placeholder={mode === "register" ? "Mínimo 6 caracteres" : "Sua senha"}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <Button
          type="submit"
          disabled={loading}
          className="h-12 w-full rounded-xl text-sm font-bold text-white shadow-md"
          style={{ backgroundColor: primaryColor }}
        >
          {loading
            ? "Aguarde..."
            : mode === "login"
            ? "Entrar e Continuar"
            : "Criar Conta e Continuar"}
        </Button>

        <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Compra protegida · Seus dados ficam salvos para agilizar próximos pedidos
        </p>
      </form>
    </div>
  );
}

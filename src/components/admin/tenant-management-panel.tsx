"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { StoreQrCodeCard } from "@/components/shared/store-qrcode-card";
import {
  updateTenantAsAdmin,
  updateTenantSubscriptionAsAdmin,
  registerManualPaymentAsAdmin,
  updateTenantOwnerAsAdmin,
  toggleTenantStatus,
  deleteTenantPermanently,
  startImpersonatingTenant,
} from "@/lib/actions/admin";
import { formatCurrency } from "@/lib/utils";
import {
  Save,
  KeyRound,
  CreditCard,
  ShieldAlert,
  ExternalLink,
  LogIn,
  Trash2,
  CheckCircle2,
  AlertCircle,
  QrCode,
  Receipt,
} from "lucide-react";

interface PlanOption {
  id: string;
  name: string;
  priceMonthly: number;
  maxProducts: number;
}

interface InvoiceItem {
  id: string;
  amount: number;
  status: string;
  dueDate: string;
  paidAt: string | null;
}

interface TenantDetailData {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  primaryColor: string;
  customDomain: string | null;
  active: boolean;
  createdAt: string;
  settings: {
    document: string | null;
    address: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
    enableCustomOrders?: boolean;
    whatsappNumber: string | null;
    customOrderWhatsapp: string | null;
  } | null;
  subscription: {
    id: string;
    planId: string;
    status: string;
    currentPeriodEnd: string | null;
    trialEndsAt: string | null;
    planName: string | null;
    planPriceMonthly: number;
  } | null;
  owner: {
    id: string;
    name: string | null;
    email: string;
  } | null;
  counts: {
    products: number;
    orders: number;
    customers: number;
    customOrders: number;
  };
  billingStatus: string;
  billingDaysRemaining: number;
  billingExpirationLabel: string;
  invoices: InvoiceItem[];
}

function toDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export function TenantManagementPanel({
  tenant,
  plans,
  isPlatformAdmin,
}: {
  tenant: TenantDetailData;
  plans: PlanOption[];
  isPlatformAdmin: boolean;
}) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [paymentDays, setPaymentDays] = useState(30);
  const [confirmSlug, setConfirmSlug] = useState("");
  const [showDeleteBox, setShowDeleteBox] = useState(false);

  async function runAction(
    section: string,
    fn: () => Promise<{ success?: boolean; error?: string; slug?: string } | void>,
    successMsg: string
  ) {
    setSavingSection(section);
    setFeedback(null);
    try {
      const res = await fn();
      if (res && "error" in res && res.error) {
        setFeedback({ type: "error", text: res.error });
      } else {
        const finalMsg =
          res && "slug" in res && res.slug
            ? `${successMsg} Link ativo: /${res.slug}`
            : successMsg;
        setFeedback({ type: "success", text: finalMsg });
        router.refresh();
      }
    } catch (err: unknown) {
      // Ignora erro interno de redirect do Next.js
      if (err && typeof err === "object" && "digest" in err) {
        throw err;
      }
      setFeedback({ type: "error", text: "Erro inesperado ao executar a ação." });
    } finally {
      setSavingSection(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Barra de Ações Rápidas */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {tenant.active ? (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
              LOJA ATIVA
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700 ring-1 ring-inset ring-red-600/20">
              BLOQUEIO ADMIN
            </span>
          )}
          <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
            Faturamento: {tenant.billingStatus} (Venc.: {tenant.billingExpirationLabel})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/${tenant.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Abrir Vitrine
          </a>
          <form
            action={async () => {
              await startImpersonatingTenant(tenant.id);
            }}
          >
            <Button type="submit" size="sm" className="gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white">
              <LogIn className="h-3.5 w-3.5" />
              Entrar no Painel da Loja
            </Button>
          </form>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-sm font-medium ${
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

      {/* Métricas */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-slate-400">Produtos</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{tenant.counts.products}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-slate-400">Pedidos</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{tenant.counts.orders}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-slate-400">Encomendas</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{tenant.counts.customOrders}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase text-slate-400">Clientes</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{tenant.counts.customers}</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Coluna Principal (2/3) */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Edição Completa dos Dados da Loja */}
          <Card className="p-5 sm:p-6">
            <CardTitle className="text-lg mb-4">Editar Dados da Loja</CardTitle>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(
                  "tenant-info",
                  () => updateTenantAsAdmin(tenant.id, fd),
                  "Dados da loja atualizados com sucesso!"
                );
              }}
              className="space-y-4"
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="admin-name">Nome Fantasia</Label>
                  <Input id="admin-name" name="name" defaultValue={tenant.name} required />
                </div>
                <div>
                  <Label htmlFor="admin-slug">Link da Loja (Slug)</Label>
                  <Input
                    key={tenant.slug}
                    id="admin-slug"
                    name="slug"
                    defaultValue={tenant.slug}
                    required
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Aceita letras, números, hífen (-) e underline (_). Ex: luma_studio3d
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="admin-doc">CNPJ / CPF</Label>
                  <Input
                    id="admin-doc"
                    name="document"
                    defaultValue={tenant.settings?.document ?? ""}
                  />
                </div>
                <div>
                  <Label htmlFor="admin-domain">Domínio Personalizado (Opcional)</Label>
                  <Input
                    id="admin-domain"
                    name="customDomain"
                    defaultValue={tenant.customDomain ?? ""}
                    placeholder="minhaloja.com.br"
                  />
                </div>
              </div>

              <label className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-amber-950">
                    Módulo de Encomendas Ativo nesta Loja
                  </span>
                  <p className="text-xs text-amber-800/85 mt-0.5">
                    Habilita a página de Encomendas, encomendas específicas na Minha Conta e o botão de WhatsApp exclusivo na página de Encomendas.
                  </p>
                </div>
                <input
                  type="checkbox"
                  name="enableCustomOrders"
                  defaultChecked={Boolean(tenant.settings?.enableCustomOrders)}
                  className="mt-1 h-5 w-5 shrink-0 accent-amber-600"
                />
              </label>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="admin-wa">WhatsApp da Loja (Para Encomendas)</Label>
                  <Input
                    id="admin-wa"
                    name="whatsappNumber"
                    defaultValue={tenant.settings?.whatsappNumber ?? ""}
                    placeholder="(00) 90000-0000"
                  />
                </div>
                <div>
                  <Label htmlFor="admin-wa-co">WhatsApp Específico de Encomendas (Opcional)</Label>
                  <Input
                    id="admin-wa-co"
                    name="customOrderWhatsapp"
                    defaultValue={tenant.settings?.customOrderWhatsapp ?? ""}
                    placeholder="Opcional"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="admin-email">E-mail de Contato</Label>
                  <Input
                    id="admin-email"
                    name="contactEmail"
                    type="email"
                    defaultValue={tenant.settings?.contactEmail ?? ""}
                  />
                </div>
                <div>
                  <Label htmlFor="admin-phone">Telefone</Label>
                  <Input
                    id="admin-phone"
                    name="contactPhone"
                    defaultValue={tenant.settings?.contactPhone ?? ""}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="admin-address">Endereço Físico</Label>
                <Input
                  id="admin-address"
                  name="address"
                  defaultValue={tenant.settings?.address ?? ""}
                />
              </div>

              <div>
                <Label htmlFor="admin-desc">Descrição</Label>
                <Textarea
                  id="admin-desc"
                  name="description"
                  defaultValue={tenant.description ?? ""}
                />
              </div>

              <Button type="submit" disabled={savingSection === "tenant-info"} className="gap-2">
                <Save className="h-4 w-4" />
                {savingSection === "tenant-info" ? "Salvando..." : "Salvar Dados da Loja"}
              </Button>
            </form>
          </Card>

          {/* 2. Plano, Status & Controle Livre de Assinatura */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <CreditCard className="h-5 w-5 text-blue-600" />
              <CardTitle className="text-lg">Plano & Assinatura (Controle Total)</CardTitle>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(
                  "sub",
                  () => updateTenantSubscriptionAsAdmin(tenant.id, fd),
                  "Assinatura e plano atualizados com sucesso!"
                );
              }}
              className="space-y-4"
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="admin-plan">Plano da Loja</Label>
                  <select
                    id="admin-plan"
                    name="planId"
                    defaultValue={tenant.subscription?.planId ?? plans[0]?.id ?? ""}
                    className="flex h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {formatCurrency(p.priceMonthly / 100)}/mês (até {p.maxProducts} prod.)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label htmlFor="admin-sub-status">Status da Assinatura</Label>
                  <select
                    id="admin-sub-status"
                    name="status"
                    defaultValue={tenant.subscription?.status ?? "TRIALING"}
                    className="flex h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="ACTIVE">ACTIVE (Ativa / Paga)</option>
                    <option value="TRIALING">TRIALING (Em Teste)</option>
                    <option value="PAST_DUE">PAST_DUE (Atrasada)</option>
                    <option value="CANCELED">CANCELED (Cancelada)</option>
                    <option value="INCOMPLETE">INCOMPLETE (Incompleta)</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="admin-period-end">Vencimento do Plano (Data Exata)</Label>
                  <Input
                    id="admin-period-end"
                    name="currentPeriodEnd"
                    type="date"
                    defaultValue={toDateInput(tenant.subscription?.currentPeriodEnd)}
                  />
                </div>
                <div>
                  <Label htmlFor="admin-trial-end">Fim do Trial (Opcional)</Label>
                  <Input
                    id="admin-trial-end"
                    name="trialEndsAt"
                    type="date"
                    defaultValue={toDateInput(tenant.subscription?.trialEndsAt)}
                  />
                </div>
              </div>

              <Button type="submit" disabled={savingSection === "sub"} className="gap-2">
                <Save className="h-4 w-4" />
                {savingSection === "sub" ? "Salvando..." : "Atualizar Plano e Datas"}
              </Button>
            </form>
          </Card>

          {/* 3. Histórico de Faturas da Loja */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Receipt className="h-5 w-5 text-emerald-600" />
              <CardTitle className="text-lg">Histórico de Faturas ({tenant.invoices.length})</CardTitle>
            </div>
            {tenant.invoices.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhuma fatura registrada para esta loja.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-slate-500">
                      <th className="py-2 pr-4">Valor</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Vencimento</th>
                      <th className="py-2">Pago em</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tenant.invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 pr-4 font-bold text-slate-900">
                          {formatCurrency(inv.amount)}
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 text-slate-500">
                          {new Date(inv.dueDate).toLocaleDateString("pt-BR")}
                        </td>
                        <td className="py-2.5 text-slate-500">
                          {inv.paidAt ? new Date(inv.paidAt).toLocaleDateString("pt-BR") : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* 4. QR Code da Loja */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <QrCode className="h-5 w-5 text-slate-700" />
              <CardTitle className="text-lg">QR Code da Vitrine</CardTitle>
            </div>
            <StoreQrCodeCard
              storeName={tenant.name}
              storeSlug={tenant.slug}
              primaryColor={tenant.primaryColor}
            />
          </Card>
        </div>

        {/* Coluna Lateral (1/3) */}
        <div className="space-y-6">
          {/* Liberação / Pagamento Manual Flexível */}
          <Card className="border-blue-200 bg-blue-50/40 p-5">
            <CardTitle className="text-base text-slate-900 mb-3">
              Liberação & Pagamento Manual
            </CardTitle>
            <p className="text-xs text-slate-600 mb-3">
              Adicione dias de acesso instantaneamente (dinheiro, PIX manual, cortesia) e desbloqueie a loja na hora.
            </p>

            <div className="flex flex-wrap gap-1.5 mb-3">
              {[7, 15, 30, 90, 365].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPaymentDays(d)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    paymentDays === d
                      ? "bg-blue-600 text-white"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-blue-50"
                  }`}
                >
                  +{d === 365 ? "1 ano" : `${d}d`}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(
                  "manual-pay",
                  () => registerManualPaymentAsAdmin(tenant.id, fd),
                  `Acesso estendido em +${paymentDays} dias e loja liberada!`
                );
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label htmlFor="pay-days">Dias</Label>
                  <Input
                    id="pay-days"
                    name="days"
                    type="number"
                    min={1}
                    value={paymentDays}
                    onChange={(e) => setPaymentDays(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="bg-white"
                  />
                </div>
                <div>
                  <Label htmlFor="pay-amount">Valor (R$)</Label>
                  <Input
                    id="pay-amount"
                    name="amount"
                    type="number"
                    step="0.01"
                    defaultValue={
                      tenant.subscription
                        ? (tenant.subscription.planPriceMonthly / 100).toFixed(2)
                        : ""
                    }
                    className="bg-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  name="createInvoice"
                  defaultChecked
                  className="h-4 w-4 accent-blue-600"
                />
                Registrar fatura paga no Financeiro
              </label>

              <Button
                type="submit"
                disabled={savingSection === "manual-pay"}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white"
              >
                {savingSection === "manual-pay"
                  ? "Liberando..."
                  : `Liberar Loja (+${paymentDays} dias)`}
              </Button>
            </form>
          </Card>

          {/* Dono / Redefinir Senha */}
          {tenant.owner && (
            <Card className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <KeyRound className="h-4 w-4 text-slate-700" />
                <CardTitle className="text-base">Dono / Acesso do Lojista</CardTitle>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const formEl = e.currentTarget;
                  const fd = new FormData(formEl);
                  runAction(
                    "owner",
                    () => updateTenantOwnerAsAdmin(tenant.id, fd),
                    "Dados de acesso do responsável atualizados!"
                  ).then(() => {
                    const pwdInput = formEl.elements.namedItem("newPassword") as HTMLInputElement | null;
                    if (pwdInput) pwdInput.value = "";
                  });
                }}
                className="space-y-3"
              >
                <input type="hidden" name="ownerId" value={tenant.owner.id} />
                <div>
                  <Label htmlFor="owner-name">Nome do Responsável</Label>
                  <Input id="owner-name" name="name" defaultValue={tenant.owner.name ?? ""} required />
                </div>
                <div>
                  <Label htmlFor="owner-email">E-mail de Login</Label>
                  <Input id="owner-email" name="email" type="email" defaultValue={tenant.owner.email} required />
                </div>
                <div>
                  <Label htmlFor="owner-pass">Redefinir Senha (Opcional)</Label>
                  <Input
                    id="owner-pass"
                    name="newPassword"
                    type="password"
                    minLength={6}
                    placeholder="Deixe vazio para manter atual"
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={savingSection === "owner"}
                  className="w-full"
                >
                  {savingSection === "owner" ? "Salvando..." : "Salvar Acesso do Dono"}
                </Button>
              </form>
            </Card>
          )}

          {/* Moderação & Exclusão Permanente */}
          <Card className="border-red-200 bg-red-50/40 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-red-600" />
              <CardTitle className="text-base text-slate-900">Zona de Risco</CardTitle>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  "toggle",
                  () => toggleTenantStatus(tenant.id),
                  tenant.active ? "Loja suspensa com sucesso." : "Loja reativada com sucesso!"
                );
              }}
            >
              <button
                type="submit"
                disabled={savingSection === "toggle"}
                className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white shadow-sm transition-colors ${
                  tenant.active
                    ? "bg-red-600 hover:bg-red-500"
                    : "bg-emerald-600 hover:bg-emerald-500"
                }`}
              >
                {tenant.active ? "Suspender Loja Imediatamente" : "Reativar Loja"}
              </button>
            </form>

            {isPlatformAdmin && (
              <div className="border-t border-red-200 pt-4 space-y-2.5">
                {!showDeleteBox ? (
                  <button
                    type="button"
                    onClick={() => setShowDeleteBox(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-300 bg-white py-2 text-xs font-bold text-red-700 hover:bg-red-50 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Excluir Loja Permanentemente
                  </button>
                ) : (
                  <div className="space-y-2.5 rounded-xl border border-red-300 bg-white p-3">
                    <p className="text-xs text-red-700 font-medium">
                      Ação irreversível! Todos os produtos, pedidos e faturas serão apagados. Digite{" "}
                      <strong className="font-mono">{tenant.slug}</strong> para confirmar:
                    </p>
                    <Input
                      value={confirmSlug}
                      onChange={(e) => setConfirmSlug(e.target.value)}
                      placeholder={tenant.slug}
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setShowDeleteBox(false);
                          setConfirmSlug("");
                        }}
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="flex-1"
                        disabled={confirmSlug.trim() !== tenant.slug || savingSection === "delete"}
                        onClick={() =>
                          runAction(
                            "delete",
                            () => deleteTenantPermanently(tenant.id, confirmSlug),
                            "Loja excluída."
                          )
                        }
                      >
                        Confirmar Exclusão
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

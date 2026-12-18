import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/tenant";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { buildWhatsappUrl } from "@/lib/whatsapp";
import { CustomOrderStatusSelect } from "@/components/dashboard/custom-order-status-select";
import {
  deleteCustomOrderRequest,
  toggleCustomOrdersModule,
  type CustomOrderStatusType,
} from "@/lib/actions/custom-orders";
import { MessageCircle, PackageCheck, Clock, Sparkles, AlertTriangle, Trash2, Power } from "lucide-react";

const STATUS_BADGES: Record<CustomOrderStatusType, { label: string; className: string }> = {
  NEW: { label: "Nova", className: "bg-blue-50 text-blue-700 border-blue-200" },
  IN_PROGRESS: { label: "Em Produção", className: "bg-amber-50 text-amber-700 border-amber-200" },
  COMPLETED: { label: "Concluída", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  CANCELED: { label: "Cancelada", className: "bg-slate-100 text-slate-600 border-slate-200" },
};

export default async function DashboardCustomOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { tenant } = await requireTenantAccess();
  const { status: statusFilter } = await searchParams;

  const validStatus =
    statusFilter && ["NEW", "IN_PROGRESS", "COMPLETED", "CANCELED"].includes(statusFilter)
      ? (statusFilter as CustomOrderStatusType)
      : undefined;

  const [requests, settings, counts, customCategoriesCount] = await Promise.all([
    prisma.customOrderRequest.findMany({
      where: {
        tenantId: tenant.id,
        ...(validStatus ? { status: validStatus } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.storeSettings.findUnique({
      where: { tenantId: tenant.id },
      select: {
        enableCustomOrders: true,
        whatsappNumber: true,
        customOrderWhatsapp: true,
        contactPhone: true,
      },
    }),
    prisma.customOrderRequest.groupBy({
      by: ["status"],
      where: { tenantId: tenant.id },
      _count: { _all: true },
    }),
    prisma.category.count({
      where: { tenantId: tenant.id, isCustomOrder: true },
    }),
  ]);

  const countByStatus = new Map(counts.map((c) => [c.status, c._count._all]));
  const totalCount = counts.reduce((acc, c) => acc + c._count._all, 0);
  const newCount = countByStatus.get("NEW") ?? 0;
  const inProgressCount = countByStatus.get("IN_PROGRESS") ?? 0;
  const completedCount = countByStatus.get("COMPLETED") ?? 0;

  const moduleEnabled = Boolean(settings?.enableCustomOrders);
  const activeWhatsapp =
    settings?.customOrderWhatsapp || settings?.whatsappNumber || settings?.contactPhone;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Encomendas</h1>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                moduleEnabled
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              {moduleEnabled ? "Módulo Ativo" : "Módulo Desativado"}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Gerencie solicitações de produtos sob encomenda recebidas pela vitrine.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form
            action={async () => {
              "use server";
              await toggleCustomOrdersModule(!moduleEnabled);
            }}
          >
            <Button
              type="submit"
              size="sm"
              variant={moduleEnabled ? "outline" : "default"}
              className={`gap-1.5 ${
                moduleEnabled
                  ? "border-red-200 text-red-600 hover:bg-red-50"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
            >
              <Power className="h-4 w-4" />
              {moduleEnabled ? "Desativar Encomendas" : "Ativar Módulo de Encomendas"}
            </Button>
          </form>
          <Link href="/dashboard/categories">
            <Button variant="outline" size="sm">
              Categorias de Encomenda ({customCategoriesCount})
            </Button>
          </Link>
          {moduleEnabled && (
            <Link href={`/${tenant.slug}/encomendas`} target="_blank">
              <Button size="sm" className="gap-1.5">
                <Sparkles className="h-4 w-4" />
                Ver página de Encomendas
              </Button>
            </Link>
          )}
        </div>
      </div>

      {!moduleEnabled && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          <div>
            <strong>Módulo de Encomendas desativado nesta loja.</strong> Sua vitrine está operando apenas com vendas automáticas (sem aba de Encomendas e sem botões de WhatsApp). Ative acima quando quiser aceitar pedidos sob encomenda.
          </div>
        </div>
      )}

      {moduleEnabled && !activeWhatsapp && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>WhatsApp não configurado!</strong> Cadastre o WhatsApp da loja (ou um número específico de encomendas) em Configurações para receber os pedidos direto no WhatsApp.
            </div>
          </div>
          <Link href="/dashboard/settings" className="shrink-0">
            <Button size="sm" variant="secondary">Configurar WhatsApp</Button>
          </Link>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Total de Encomendas</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{totalCount}</p>
        </Card>
        <Card className="p-4 border-blue-100 bg-blue-50/40">
          <p className="text-xs font-semibold text-blue-700">Novas</p>
          <p className="mt-1 text-2xl font-bold text-blue-900">{newCount}</p>
        </Card>
        <Card className="p-4 border-amber-100 bg-amber-50/40">
          <p className="text-xs font-semibold text-amber-700">Em Produção</p>
          <p className="mt-1 text-2xl font-bold text-amber-900">{inProgressCount}</p>
        </Card>
        <Card className="p-4 border-emerald-100 bg-emerald-50/40">
          <p className="text-xs font-semibold text-emerald-700">Concluídas</p>
          <p className="mt-1 text-2xl font-bold text-emerald-900">{completedCount}</p>
        </Card>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "", label: "Todas" },
          { key: "NEW", label: "Novas" },
          { key: "IN_PROGRESS", label: "Em Produção" },
          { key: "COMPLETED", label: "Concluídas" },
          { key: "CANCELED", label: "Canceladas" },
        ].map((tab) => {
          const isActive = (validStatus || "") === tab.key;
          return (
            <Link
              key={tab.key || "all"}
              href={tab.key ? `/dashboard/custom-orders?status=${tab.key}` : "/dashboard/custom-orders"}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Lista responsiva */}
      <div className="space-y-3">
        {requests.length === 0 ? (
          <Card className="p-10 text-center">
            <PackageCheck className="mx-auto h-10 w-10 text-slate-300 mb-3" />
            <p className="font-semibold text-slate-700">Nenhuma encomenda encontrada</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Marque categorias como &ldquo;Sob Encomenda&rdquo; na tela de Categorias para que clientes solicitem encomendas pelo WhatsApp da sua loja.
            </p>
          </Card>
        ) : (
          requests.map((req) => {
            const badge = STATUS_BADGES[req.status as CustomOrderStatusType] ?? STATUS_BADGES.NEW;
            const replyUrl = buildWhatsappUrl(
              req.customerPhone,
              `Olá ${req.customerName}! Recebemos sua encomenda de ${req.quantity}x ${req.productName} na loja ${tenant.name}. Vamos alinhar os detalhes!`
            );

            return (
              <Card key={req.id} className="p-4 sm:p-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-400">
                        #{req.id.slice(-6).toUpperCase()}
                      </span>
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}>
                        {badge.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="h-3 w-3" />
                        {new Date(req.createdAt).toLocaleString("pt-BR")}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">
                      {req.quantity}x {req.productName}
                    </h3>

                    <p className="text-sm text-slate-600">
                      <strong>Cliente:</strong> {req.customerName} · <strong>WhatsApp:</strong> {req.customerPhone}
                    </p>

                    {req.notes && (
                      <p className="rounded-lg bg-slate-50 border border-slate-100 p-2.5 text-xs text-slate-700 whitespace-pre-wrap">
                        <strong>Detalhes:</strong> {req.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <CustomOrderStatusSelect
                      requestId={req.id}
                      initialStatus={req.status as CustomOrderStatusType}
                    />
                    {replyUrl && (
                      <a
                        href={replyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25d366] px-3 text-xs font-bold text-white shadow-sm hover:bg-[#1fb857] transition"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Responder no WhatsApp
                      </a>
                    )}
                    <form
                      action={async () => {
                        "use server";
                        await deleteCustomOrderRequest(req.id);
                      }}
                    >
                      <button
                        type="submit"
                        title="Excluir encomenda"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </form>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

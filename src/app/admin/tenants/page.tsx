import { requirePlatformAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { calculateBillingInfo } from "@/lib/billing";
import { startImpersonatingTenant } from "@/lib/actions/admin";
import Link from "next/link";
import { Search, LogIn, ExternalLink } from "lucide-react";

const PAGE_SIZE = 50;

export default async function AdminTenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; status?: string }>;
}) {
  await requirePlatformAdmin();
  const params = await searchParams;
  const q = params.q || "";
  const statusFilter = params.status || "all";
  const page = Math.max(1, parseInt(params.page || "1", 10) || 1);

  const whereClause = {
    ...(q
      ? {
          OR: [{ name: { contains: q } }, { slug: { contains: q } }],
        }
      : {}),
    ...(statusFilter === "suspended" ? { active: false } : {}),
  };

  // Query única e enxuta: sem logoUrl, sem settings/banners Base64 e sem N+1 de billing
  const [tenants, totalTenants] = await Promise.all([
    prisma.tenant.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      skip: statusFilter === "all" || statusFilter === "suspended" ? (page - 1) * PAGE_SIZE : 0,
      take: statusFilter === "all" || statusFilter === "suspended" ? PAGE_SIZE : 200,
      select: {
        id: true,
        name: true,
        slug: true,
        active: true,
        createdAt: true,
        subscription: {
          select: {
            status: true,
            currentPeriodEnd: true,
            trialEndsAt: true,
            plan: {
              select: {
                name: true,
                maxProducts: true,
              },
            },
          },
        },
        members: {
          where: { role: "STORE_OWNER" },
          take: 1,
          select: {
            user: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        },
        _count: {
          select: { products: true },
        },
      },
    }),
    prisma.tenant.count({ where: whereClause }),
  ]);

  let tenantsWithBilling = tenants.map((tenant) => ({
    ...tenant,
    billing: calculateBillingInfo(tenant.createdAt, tenant.subscription),
  }));

  if (statusFilter === "active") {
    tenantsWithBilling = tenantsWithBilling.filter(
      (t) => t.active && (t.billing.status === "ACTIVE" || t.billing.status === "WARNING")
    );
  } else if (statusFilter === "trial") {
    tenantsWithBilling = tenantsWithBilling.filter(
      (t) => t.active && t.billing.status === "TRIAL"
    );
  } else if (statusFilter === "blocked") {
    tenantsWithBilling = tenantsWithBilling.filter(
      (t) => t.active && (t.billing.status === "BLOCKED" || t.billing.status === "PAST_DUE")
    );
  }

  const totalPages =
    statusFilter === "all" || statusFilter === "suspended"
      ? Math.max(1, Math.ceil(totalTenants / PAGE_SIZE))
      : 1;

  const filterTabs = [
    { key: "all", label: "Todas" },
    { key: "active", label: "Ativas (Pagas)" },
    { key: "trial", label: "Em Trial" },
    { key: "blocked", label: "Vencidas / Bloqueadas" },
    { key: "suspended", label: "Suspensas Admin" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Lojas Cadastradas</h1>
          <p className="mt-1 text-sm text-slate-500">
            Gerencie todas as lojas virtuais da plataforma com controle total.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
          <form className="relative w-full sm:w-64">
            <input type="hidden" name="status" value={statusFilter} />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Buscar por nome ou link..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </form>
          <Link
            href="/admin/tenants/new"
            className="whitespace-nowrap rounded-xl bg-slate-900 px-4 py-2 text-center text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            + Cadastrar Loja
          </Link>
        </div>
      </div>

      {/* Filtros Rápidos */}
      <div className="flex flex-wrap gap-2">
        {filterTabs.map((tab) => {
          const isActive = statusFilter === tab.key;
          return (
            <Link
              key={tab.key}
              href={`/admin/tenants?status=${tab.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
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

      {/* Mobile Cards */}
      <div className="grid gap-3 md:hidden">
        {tenantsWithBilling.map((tenant) => {
          const owner = tenant.members[0]?.user;
          return (
            <Card key={tenant.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{tenant.name}</p>
                  <a
                    href={`/${tenant.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-blue-600 hover:underline"
                  >
                    /{tenant.slug}
                  </a>
                </div>
                {!tenant.active ? (
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                    Bloqueio Admin
                  </span>
                ) : tenant.billing.status === "ACTIVE" ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    Ativa
                  </span>
                ) : tenant.billing.status === "TRIAL" ? (
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                    Trial ({tenant.billing.daysRemaining}d)
                  </span>
                ) : (
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                    Vencida
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-600 space-y-0.5">
                <p>
                  <strong>Dono:</strong> {owner?.name || "N/A"} ({owner?.email || "—"})
                </p>
                <p>
                  <strong>Plano:</strong> {tenant.subscription?.plan?.name || "Sem Plano"} ·{" "}
                  <strong>Produtos:</strong> {tenant._count.products}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Link
                  href={`/admin/tenants/${tenant.id}`}
                  className="flex-1 rounded-lg bg-slate-900 py-2 text-center text-xs font-bold text-white"
                >
                  Gerenciar Loja
                </Link>
                <form
                  action={async () => {
                    "use server";
                    await startImpersonatingTenant(tenant.id);
                  }}
                >
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-bold text-white"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Painel
                  </button>
                </form>
              </div>
            </Card>
          );
        })}
        {tenantsWithBilling.length === 0 && (
          <Card className="p-8 text-center text-sm text-slate-500">Nenhuma loja encontrada.</Card>
        )}
      </div>

      {/* Desktop Table */}
      <Card className="hidden md:block p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr className="border-b text-slate-500">
                <th className="px-6 py-4 font-medium">Nome da Loja</th>
                <th className="px-6 py-4 font-medium">Dono (Responsável)</th>
                <th className="px-6 py-4 font-medium">Plano</th>
                <th className="px-6 py-4 font-medium">Produtos</th>
                <th className="px-6 py-4 font-medium">Status</th>
                <th className="px-6 py-4 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {tenantsWithBilling.map((tenant) => {
                const owner = tenant.members[0]?.user;
                return (
                  <tr key={tenant.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-900">{tenant.name}</div>
                      <a
                        href={`/${tenant.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                      >
                        /{tenant.slug}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-slate-900">{owner?.name || "Desconhecido"}</div>
                      <div className="text-xs text-slate-500">{owner?.email}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      {tenant.subscription?.plan?.name || "Sem Plano"}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {tenant._count.products}{" "}
                      {tenant.subscription?.plan?.maxProducts
                        ? `/ ${tenant.subscription.plan.maxProducts}`
                        : ""}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        {!tenant.active ? (
                          <span className="w-fit inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/10">
                            Bloqueio Admin
                          </span>
                        ) : tenant.billing.status === "TRIAL" ? (
                          <span className="w-fit inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                            Trial ({tenant.billing.daysRemaining} dias)
                          </span>
                        ) : tenant.billing.status === "ACTIVE" ? (
                          <span className="w-fit inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                            Ativa (Pago)
                          </span>
                        ) : (
                          <span className="w-fit inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/10">
                            Vencida / Suspensa
                          </span>
                        )}
                        {tenant.billing.status !== "BLOCKED" && (
                          <span className="text-xs text-slate-500">
                            Venc.:{" "}
                            {tenant.billing.status === "TRIAL"
                              ? tenant.billing.trialEndsAt.toLocaleDateString("pt-BR")
                              : tenant.billing.currentPeriodEnd
                              ? tenant.billing.currentPeriodEnd.toLocaleDateString("pt-BR")
                              : "-"}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-3">
                        <form
                          action={async () => {
                            "use server";
                            await startImpersonatingTenant(tenant.id);
                          }}
                        >
                          <button
                            type="submit"
                            title="Entrar no painel desta loja"
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition"
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            Painel
                          </button>
                        </form>
                        <Link
                          href={`/admin/tenants/${tenant.id}`}
                          className="text-sm font-semibold text-blue-600 hover:text-blue-900"
                        >
                          Gerenciar &rarr;
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {tenantsWithBilling.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    Nenhuma loja encontrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-3 text-sm">
            <span className="text-slate-500">
              Página {page} de {totalPages} ({totalTenants} lojas)
            </span>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/admin/tenants?status=${statusFilter}&${q ? `q=${encodeURIComponent(q)}&` : ""}page=${page - 1}`}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                >
                  Anterior
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/admin/tenants?status=${statusFilter}&${q ? `q=${encodeURIComponent(q)}&` : ""}page=${page + 1}`}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                >
                  Próxima
                </Link>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

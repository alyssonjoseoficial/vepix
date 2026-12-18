import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { calculateBillingInfo } from "@/lib/billing";
import { TenantManagementPanel } from "@/components/admin/tenant-management-panel";
import Link from "next/link";

export default async function AdminTenantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requirePlatformAdmin();
  const { id } = await params;

  const [tenant, plans] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        primaryColor: true,
        customDomain: true,
        active: true,
        createdAt: true,
        settings: {
          select: {
            document: true,
            address: true,
            contactEmail: true,
            contactPhone: true,
            enableCustomOrders: true,
            whatsappNumber: true,
            customOrderWhatsapp: true,
          },
        },
        subscription: {
          select: {
            id: true,
            planId: true,
            status: true,
            currentPeriodEnd: true,
            trialEndsAt: true,
            plan: { select: { name: true, priceMonthly: true } },
          },
        },
        members: {
          where: { role: "STORE_OWNER" },
          take: 1,
          select: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
        invoices: {
          orderBy: { createdAt: "desc" },
          take: 15,
          select: {
            id: true,
            amount: true,
            status: true,
            dueDate: true,
            paidAt: true,
          },
        },
        _count: {
          select: {
            products: true,
            orders: true,
            customers: true,
            customOrders: true,
          },
        },
      },
    }),
    prisma.plan.findMany({
      orderBy: { priceMonthly: "asc" },
      select: {
        id: true,
        name: true,
        priceMonthly: true,
        maxProducts: true,
      },
    }),
  ]);

  if (!tenant) notFound();

  const owner = tenant.members[0]?.user ?? null;
  const billing = calculateBillingInfo(tenant.createdAt, tenant.subscription);

  const billingStatusLabels: Record<string, string> = {
    ACTIVE: "Ativa",
    TRIAL: `Trial (${billing.daysRemaining}d)`,
    WARNING: `Vencendo (${billing.daysRemaining}d)`,
    PAST_DUE: `Atrasada (${billing.daysRemaining}d)`,
    BLOCKED: "Bloqueada (Inadimplente)",
  };

  const billingExpirationLabel =
    billing.status === "TRIAL"
      ? billing.trialEndsAt.toLocaleDateString("pt-BR")
      : billing.currentPeriodEnd
      ? billing.currentPeriodEnd.toLocaleDateString("pt-BR")
      : "N/A";

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{tenant.name}</h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Gestão Completa da Loja · ID: <span className="font-mono">{tenant.id}</span> · Criada em{" "}
            {new Date(tenant.createdAt).toLocaleDateString("pt-BR")}
          </p>
        </div>
        <Link
          href="/admin/tenants"
          className="text-sm font-semibold text-blue-600 hover:underline shrink-0"
        >
          &larr; Voltar para Lojas
        </Link>
      </div>

      <TenantManagementPanel
        isPlatformAdmin={session.user.role === "PLATFORM_ADMIN"}
        plans={plans}
        tenant={{
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          description: tenant.description,
          primaryColor: tenant.primaryColor,
          customDomain: tenant.customDomain,
          active: tenant.active,
          createdAt: tenant.createdAt.toISOString(),
          settings: tenant.settings,
          subscription: tenant.subscription
            ? {
                id: tenant.subscription.id,
                planId: tenant.subscription.planId,
                status: tenant.subscription.status,
                currentPeriodEnd: tenant.subscription.currentPeriodEnd
                  ? tenant.subscription.currentPeriodEnd.toISOString()
                  : null,
                trialEndsAt: tenant.subscription.trialEndsAt
                  ? tenant.subscription.trialEndsAt.toISOString()
                  : null,
                planName: tenant.subscription.plan?.name ?? null,
                planPriceMonthly: tenant.subscription.plan?.priceMonthly ?? 0,
              }
            : null,
          owner,
          counts: tenant._count,
          billingStatus: billingStatusLabels[billing.status] || billing.status,
          billingDaysRemaining: billing.daysRemaining,
          billingExpirationLabel,
          invoices: tenant.invoices.map((inv) => ({
            id: inv.id,
            amount: Number(inv.amount),
            status: inv.status,
            dueDate: inv.dueDate.toISOString(),
            paidAt: inv.paidAt ? inv.paidAt.toISOString() : null,
          })),
        }}
      />
    </div>
  );
}

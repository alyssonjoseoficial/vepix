export const dynamic = "force-dynamic";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { DashboardLayoutClient } from "@/components/dashboard/dashboard-layout-client";
import { getCurrentTenant, getImpersonatedTenantId } from "@/lib/tenant";
import { calculateBillingInfo } from "@/lib/billing";
import { BillingBlock } from "@/components/dashboard/billing-block";
import { stopImpersonatingTenant } from "@/lib/actions/admin";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const impersonatedTenantId = await getImpersonatedTenantId();
  const isImpersonating = Boolean(impersonatedTenantId);

  const tenant = await getCurrentTenant();
  if (!tenant) {
    if (session.user.role === "PLATFORM_ADMIN" || session.user.role === "PLATFORM_OPERATOR") {
      redirect("/admin");
    }
    redirect("/register");
  }

  const billingInfo = calculateBillingInfo(tenant.createdAt, tenant.subscription);

  return (
    <div className="min-h-screen flex flex-col">
      {isImpersonating && (
        <div className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 bg-indigo-900 px-4 py-2 text-xs sm:text-sm text-white shadow-md">
          <div>
            <strong>Modo Suporte SuperAdmin:</strong> Você está gerenciando o painel da loja{" "}
            <span className="underline font-bold">{tenant.name}</span> (/{tenant.slug}).
          </div>
          <form action={stopImpersonatingTenant}>
            <button
              type="submit"
              className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-indigo-900 hover:bg-indigo-50 transition"
            >
              Sair e Voltar ao SuperAdmin
            </button>
          </form>
        </div>
      )}

      <DashboardLayoutClient
        user={session.user}
        storeName={tenant.name}
        storeSlug={tenant.slug}
        storeLogo={tenant.logoUrl}
      >
        {!isImpersonating && billingInfo.status === "BLOCKED" ? (
          <BillingBlock
            tenantId={tenant.id}
            billingStatus={billingInfo.status}
            daysRemaining={billingInfo.daysRemaining}
          />
        ) : (
          <>
            {billingInfo.status === "WARNING" && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-lg mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                <div className="text-sm">
                  <strong>Atenção:</strong> Sua assinatura vence em {billingInfo.daysRemaining}{" "}
                  {billingInfo.daysRemaining === 1 ? "dia" : "dias"}. Para evitar o bloqueio da sua loja, renove agora.
                </div>
                <Link
                  href="/dashboard/billing"
                  className="bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded text-sm font-medium transition text-center shrink-0"
                >
                  Renovar Assinatura
                </Link>
              </div>
            )}

            {billingInfo.status === "PAST_DUE" && (
              <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                <div className="text-sm">
                  <strong>Assinatura Vencida:</strong> Você está no período de carência. Sua loja será bloqueada em{" "}
                  {billingInfo.daysRemaining} {billingInfo.daysRemaining === 1 ? "dia" : "dias"}.
                </div>
                <Link
                  href="/dashboard/billing"
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded text-sm font-medium transition text-center shrink-0"
                >
                  Regularizar Agora
                </Link>
              </div>
            )}

            {children}
          </>
        )}
      </DashboardLayoutClient>
    </div>
  );
}

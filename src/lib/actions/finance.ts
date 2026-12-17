"use server";

import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/admin";
import { revalidatePath } from "next/cache";

export async function getFinancialMetrics() {
  await requirePlatformAdmin();

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    activeSubscriptions,
    paidInvoicesSum,
    overdueInvoicesSum,
    newTenantsCount,
    canceledCount,
  ] = await Promise.all([
    prisma.subscription.findMany({
      where: { status: "ACTIVE" },
      select: { plan: { select: { priceMonthly: true } } },
    }),
    prisma.invoice.aggregate({
      where: {
        status: "PAID",
        paidAt: { gte: startOfMonth },
      },
      _sum: { amount: true },
    }),
    prisma.invoice.aggregate({
      where: { status: "OVERDUE" },
      _sum: { amount: true },
    }),
    prisma.tenant.count({
      where: { createdAt: { gte: startOfMonth } },
    }),
    prisma.subscription.count({
      where: { status: "CANCELED" },
    }),
  ]);

  const mrr = activeSubscriptions.reduce(
    (acc, sub) => acc + (sub.plan?.priceMonthly || 0) / 100,
    0
  );
  const revenueThisMonth = Number(paidInvoicesSum._sum.amount ?? 0);
  const overdueAmount = Number(overdueInvoicesSum._sum.amount ?? 0);

  return {
    mrr,
    revenueThisMonth,
    overdueAmount,
    newTenantsCount,
    canceledCount,
  };
}

// Action para popular banco com dados fictícios para vermos no painel
export async function seedDummyInvoices(formData?: FormData) {
  await requirePlatformAdmin();

  // Deletar faturas antigas
  await prisma.invoice.deleteMany({});

  const subscriptions = await prisma.subscription.findMany({
    include: { plan: true, tenant: true },
  });

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15);

  for (const sub of subscriptions) {
    if (!sub.plan) continue;

    // plan.priceMonthly está em centavos, então dividimos por 100 para o Decimal(10, 2)
    const exactAmount = sub.plan.priceMonthly / 100;

    // Fatura do Mês Passado (Paga)
    await prisma.invoice.create({
      data: {
        tenantId: sub.tenantId,
        subscriptionId: sub.id,
        amount: exactAmount,
        status: "PAID",
        dueDate: lastMonth,
        paidAt: new Date(lastMonth.getTime() + 86400000 * 2), // Pago 2 dias depois
      }
    });

    if (sub.status === "ACTIVE") {
      // Fatura deste mês (Paga hoje)
      await prisma.invoice.create({
        data: {
          tenantId: sub.tenantId,
          subscriptionId: sub.id,
          amount: exactAmount,
          status: "PAID",
          dueDate: startOfMonth,
          paidAt: now,
        }
      });
    } else if (sub.status === "PAST_DUE") {
      // Fatura deste mês (Vencida)
      await prisma.invoice.create({
        data: {
          tenantId: sub.tenantId,
          subscriptionId: sub.id,
          amount: exactAmount,
          status: "OVERDUE",
          dueDate: new Date(now.getFullYear(), now.getMonth(), now.getDate() - 5), // Venceu há 5 dias
        }
      });
    } else if (sub.status === "CANCELED") {
      // Fatura deste mês (Cancelada)
      await prisma.invoice.create({
        data: {
          tenantId: sub.tenantId,
          subscriptionId: sub.id,
          amount: exactAmount,
          status: "CANCELED",
          dueDate: startOfMonth,
        }
      });
    }
  }

  revalidatePath("/admin/finance");
}

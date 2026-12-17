import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/tenant";
import { Card, CardTitle } from "@/components/ui/card";
import { formatCurrency, formatOrderStatus } from "@/lib/utils";
import Link from "next/link";
import { Package, ShoppingBag, Users, Sparkles, QrCode, ClipboardList } from "lucide-react";
import { AnalyticsChart } from "@/components/dashboard/analytics-chart";

export default async function DashboardPage() {
  const { tenant } = await requireTenantAccess();

  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
  fourteenDaysAgo.setHours(0, 0, 0, 0);

  const [orders, revenue, recentPaidOrders, productCount, orderCount, customerCount] =
    await Promise.all([
      prisma.order.findMany({
        where: { tenantId: tenant.id },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          customerName: true,
          total: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.order.aggregate({
        where: { tenantId: tenant.id, status: { in: ["PAID", "SHIPPED", "DELIVERED"] } },
        _sum: { total: true },
      }),
      prisma.order.findMany({
        where: {
          tenantId: tenant.id,
          status: { in: ["PAID", "SHIPPED", "DELIVERED"] },
          createdAt: { gte: fourteenDaysAgo },
        },
        select: {
          total: true,
          createdAt: true,
        },
      }),
      prisma.product.count({ where: { tenantId: tenant.id } }),
      prisma.order.count({ where: { tenantId: tenant.id } }),
      prisma.customer.count({ where: { tenantId: tenant.id } }),
    ]);

  const dailyData: Record<string, number> = {};
  const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    dailyData[dateFormatter.format(d)] = 0;
  }

  for (const order of recentPaidOrders) {
    const dateString = dateFormatter.format(order.createdAt);
    if (dailyData[dateString] !== undefined) {
      dailyData[dateString] += Number(order.total);
    }
  }

  const chartData = Object.entries(dailyData).map(([name, total]) => ({
    name,
    total,
  }));

  const stats = [
    { label: "Produtos", value: productCount, icon: Package },
    { label: "Pedidos", value: orderCount, icon: ShoppingBag },
    { label: "Clientes", value: customerCount, icon: Users },
    {
      label: "Receita",
      value: formatCurrency(Number(revenue._sum.total ?? 0)),
      icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Visão geral</h1>
          <p className="mt-1 text-sm text-slate-500">
            Bem-vindo de volta. Sua loja está no ar em{" "}
            <a href={`/${tenant.slug}`} target="_blank" rel="noreferrer" className="font-bold text-blue-600 hover:underline">
              /{tenant.slug}
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/qrcode"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50 transition"
          >
            <QrCode className="h-4 w-4 text-blue-600" />
            QR Code da Loja
          </Link>
          <Link
            href="/dashboard/custom-orders"
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 shadow-sm hover:bg-amber-100 transition"
          >
            <ClipboardList className="h-4 w-4 text-amber-600" />
            Encomendas
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-slate-500">{stat.label}</p>
                <p className="mt-1.5 text-xl sm:text-2xl font-bold text-slate-900 truncate">{stat.value}</p>
              </div>
              <stat.icon className="h-7 w-7 sm:h-8 sm:w-8 text-blue-600 shrink-0" />
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardTitle>Receita Diária (Últimos 14 dias)</CardTitle>
          <div className="mt-4">
            <AnalyticsChart 
              data={chartData} 
            />
          </div>
        </Card>
        
        <Card className="lg:col-span-3">
        <CardTitle>Pedidos recentes</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-slate-500">
                <th className="py-3 pr-4">Cliente</th>
                <th className="py-3 pr-4">Total</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3">Data</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    Nenhum pedido ainda. Compartilhe sua loja!
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="border-b border-slate-100">
                    <td className="py-3 pr-4 font-medium">{order.customerName}</td>
                    <td className="py-3 pr-4">{formatCurrency(Number(order.total))}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        {formatOrderStatus(order.status)}
                      </span>
                    </td>
                    <td className="py-3">
                      {new Date(order.createdAt).toLocaleDateString("pt-BR")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
      </div>
    </div>
  );
}

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/tenant";
import { Card } from "@/components/ui/card";
import { formatCurrency, formatOrderStatus } from "@/lib/utils";

const PAGE_SIZE = 50;

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { tenant } = await requireTenantAccess();
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, parseInt(pageParam || "1", 10) || 1);

  const [orders, totalOrders] = await Promise.all([
    prisma.order.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        customerName: true,
        customerEmail: true,
        total: true,
        paymentMethod: true,
        status: true,
        _count: { select: { items: true } },
      },
    }),
    prisma.order.count({ where: { tenantId: tenant.id } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalOrders / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-slate-900">Pedidos ({totalOrders})</h1>
      </div>
      {/* Mobile Cards */}
      <div className="grid gap-3 md:hidden">
        {orders.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-400">Nenhum pedido encontrado.</Card>
        ) : (
          orders.map((order) => (
            <Link key={order.id} href={`/dashboard/orders/${order.id}`}>
              <Card className="p-4 space-y-2 hover:border-blue-300 transition">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-blue-600">
                    #{order.id.slice(-8)}
                  </span>
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    {formatOrderStatus(order.status)}
                  </span>
                </div>
                <p className="font-semibold text-slate-900">{order.customerName}</p>
                <p className="text-xs text-slate-500">{order.customerEmail}</p>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-sm">
                  <span className="text-xs text-slate-500">
                    {order._count.items} item(ns) · {order.paymentMethod ?? "—"}
                  </span>
                  <span className="font-bold text-slate-900">
                    {formatCurrency(Number(order.total))}
                  </span>
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>

      {/* Desktop Table */}
      <Card className="hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b text-slate-500">
                <th className="py-3 pr-4">#</th>
                <th className="py-3 pr-4">Cliente</th>
                <th className="py-3 pr-4">Itens</th>
                <th className="py-3 pr-4">Total</th>
                <th className="py-3 pr-4">Pagamento</th>
                <th className="py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-slate-100 hover:bg-slate-50 transition">
                  <td className="py-3 pr-4 font-mono text-xs">
                    <Link href={`/dashboard/orders/${order.id}`} className="text-blue-600 hover:underline">
                      {order.id.slice(-8)}
                    </Link>
                  </td>
                  <td className="py-3 pr-4">
                    <Link href={`/dashboard/orders/${order.id}`} className="block">
                      <p className="font-medium text-slate-900 hover:text-blue-600">{order.customerName}</p>
                      <p className="text-slate-500">{order.customerEmail}</p>
                    </Link>
                  </td>
                  <td className="py-3 pr-4">{order._count.items}</td>
                  <td className="py-3 pr-4">{formatCurrency(Number(order.total))}</td>
                  <td className="py-3 pr-4">{order.paymentMethod ?? "—"}</td>
                  <td className="py-3">
                    <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                      {formatOrderStatus(order.status)}
                    </span>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Nenhum pedido encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
            <span className="text-slate-500">
              Página {page} de {totalPages}
            </span>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/dashboard/orders?page=${page - 1}`}
                  className="rounded-md border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Anterior
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/dashboard/orders?page=${page + 1}`}
                  className="rounded-md border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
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

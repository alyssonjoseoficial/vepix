import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/tenant";
import { createCategory } from "@/lib/actions/store";
import { Card, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { CategoryListItem } from "@/components/dashboard/category-list-item";

export default async function CategoriesPage() {
  const { tenant } = await requireTenantAccess();
  const [categories, settings] = await Promise.all([
    prisma.category.findMany({
      where: { tenantId: tenant.id },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        isCustomOrder: true,
        _count: { select: { products: true } },
      },
    }),
    prisma.storeSettings.findUnique({
      where: { tenantId: tenant.id },
      select: { enableCustomOrders: true },
    }),
  ]);
  const customOrdersEnabled = Boolean(settings?.enableCustomOrders);

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <Card>
        <CardTitle>Nova categoria</CardTitle>
        <form action={createCategory} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="name">Nome</Label>
            <Input id="name" name="name" required placeholder="Ex: Bolos Personalizados" />
          </div>
          <label className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 cursor-pointer hover:bg-amber-50 transition">
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-amber-900">
                Pedidos Sob Encomenda (WhatsApp)
              </div>
              <p className="text-xs text-amber-800/80">
                Produtos desta categoria aparecerão no ambiente de Encomendas e serão solicitados pelo WhatsApp de encomendas.
                {!customOrdersEnabled && (
                  <span className="block mt-1 font-semibold text-amber-950">
                    Obs.: o módulo de Encomendas está desativado — ative em Configurações ou Encomendas para exibir na loja.
                  </span>
                )}
              </p>
            </div>
            <input
              type="checkbox"
              name="isCustomOrder"
              className="mt-1 h-5 w-5 shrink-0 accent-amber-600"
            />
          </label>
          <Button type="submit" className="w-full">
            Criar categoria
          </Button>
        </form>
      </Card>

      <Card>
        <CardTitle>Categorias ({categories.length})</CardTitle>
        <div className="mt-6 space-y-3">
          {categories.length === 0 ? (
            <p className="text-sm text-slate-400">Nenhuma categoria cadastrada.</p>
          ) : (
            categories.map((category) => (
              <CategoryListItem key={category.id} category={category} />
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

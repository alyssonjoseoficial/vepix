import { prisma } from "@/lib/prisma";
import { requireTenantAccess } from "@/lib/tenant";
import { deleteProduct } from "@/lib/actions/store";
import { Card, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { ProductForm } from "./product-form";
import { ProductFilter } from "@/components/dashboard/product-filter";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; q?: string; category?: string }>;
}) {
  const { tenant } = await requireTenantAccess();
  const { edit, q, category } = await searchParams;

  const whereClause: any = { tenantId: tenant.id };
  
  if (q) {
    whereClause.name = { contains: q };
  }
  
  if (category === "none") {
    whereClause.categoryId = null;
  } else if (category && category !== "all") {
    whereClause.categoryId = category;
  }

  const [products, categories, editingProductRaw] = await Promise.all([
    prisma.product.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        price: true,
        stock: true,
        imageUrls: true,
        category: { select: { name: true } },
      },
    }),
    prisma.category.findMany({
      where: { tenantId: tenant.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    edit
      ? prisma.product.findFirst({
          where: { id: edit, tenantId: tenant.id },
        })
      : Promise.resolve(null),
  ]);

  const editingProduct = editingProductRaw
    ? {
        ...editingProductRaw,
        price: Number(editingProductRaw.price),
        comparePrice: editingProductRaw.comparePrice ? Number(editingProductRaw.comparePrice) : null,
      }
    : null;

  return (
    <div className="grid gap-8 xl:grid-cols-[380px_1fr]">
      <Card>
        <CardTitle>{editingProduct ? "Editar produto" : "Novo produto"}</CardTitle>
        <ProductForm key={editingProduct?.id || `new-${products[0]?.id || 'empty'}`} categories={categories} editingProduct={editingProduct} />
      </Card>

      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <CardTitle>Produtos ({products.length})</CardTitle>
        </div>
        
        <ProductFilter categories={categories} />

        <div className="mt-6 space-y-4">
          {products.length === 0 ? (
            <p className="text-slate-400">Nenhum produto cadastrado.</p>
          ) : (
            products.map((product) => (
              <div
                key={product.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-100 p-4"
              >
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  {Array.isArray(product.imageUrls) && product.imageUrls.length > 0 ? (
                    <div className="relative h-12 w-12 shrink-0 rounded-md overflow-hidden bg-slate-100">
                      <Image src={String(product.imageUrls[0])} alt={product.name} fill sizes="48px" className="object-cover" />
                    </div>
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-400">
                      <span className="text-xs">Sem img</span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{product.name}</p>
                    <p className="text-xs sm:text-sm text-slate-500">
                      {formatCurrency(Number(product.price))} · Estoque: {product.stock}
                      {product.category ? ` · ${product.category.name}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link href={`/dashboard/products?edit=${product.id}`}>
                    <Button type="button" variant="secondary" size="sm">
                      Editar
                    </Button>
                  </Link>
                  <form action={deleteProduct.bind(null, product.id)}>
                    <Button type="submit" variant="destructive" size="sm">
                      Excluir
                    </Button>
                  </form>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

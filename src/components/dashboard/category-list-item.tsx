"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteCategory, updateCategory } from "@/lib/actions/store";
import { MessageCircle } from "lucide-react";

export function CategoryListItem({
  category,
}: {
  category: {
    id: string;
    name: string;
    isCustomOrder: boolean;
    _count: { products: number };
  };
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    await updateCategory(category.id, formData);
    setLoading(false);
    setIsEditing(false);
  }

  if (isEditing) {
    return (
      <form
        onSubmit={handleUpdate}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4"
      >
        <Input
          name="name"
          defaultValue={category.name}
          required
          autoFocus
          disabled={loading}
        />
        <label className="flex items-center gap-2.5 text-xs font-medium text-amber-900 cursor-pointer">
          <input
            type="checkbox"
            name="isCustomOrder"
            defaultChecked={category.isCustomOrder}
            disabled={loading}
            className="h-4 w-4 accent-amber-600"
          />
          Categoria Sob Encomenda (pedidos via WhatsApp)
        </label>
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsEditing(false)}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button type="submit" size="sm" disabled={loading}>
            {loading ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-100 p-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-slate-900">{category.name}</p>
          {category.isCustomOrder && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              <MessageCircle className="h-3 w-3" />
              Sob Encomenda
            </span>
          )}
        </div>
        <p className="text-sm text-slate-500 mt-0.5">
          {category._count.products} produto(s)
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsEditing(true)}
        >
          Editar
        </Button>
        <form action={deleteCategory.bind(null, category.id)}>
          <Button type="submit" variant="destructive" size="sm">
            Excluir
          </Button>
        </form>
      </div>
    </div>
  );
}

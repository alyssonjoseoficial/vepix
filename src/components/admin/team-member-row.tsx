"use client";

import { useState } from "react";
import { updateSuperAdminUser, deleteSuperAdminUser } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function TeamMemberRow({
  user,
  isSelf,
  canManage,
}: {
  user: {
    id: string;
    name: string | null;
    email: string;
    role: string;
    createdAt: string;
  };
  isSelf: boolean;
  canManage: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await updateSuperAdminUser(user.id, fd);
    setLoading(false);
    if (res?.error) {
      setError(res.error);
    } else {
      setEditing(false);
    }
  }

  async function handleDelete() {
    if (!confirm(`Remover ${user.name || user.email} da equipe SuperAdmin?`)) return;
    setLoading(true);
    const res = await deleteSuperAdminUser(user.id);
    setLoading(false);
    if (res?.error) setError(res.error);
  }

  if (editing) {
    return (
      <tr className="bg-slate-50">
        <td colSpan={5} className="px-6 py-4">
          <form onSubmit={handleSave} className="grid sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="text-xs font-semibold text-slate-600">Nome</label>
              <Input name="name" defaultValue={user.name || ""} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Nível de Acesso</label>
              <select
                name="role"
                defaultValue={user.role}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="PLATFORM_ADMIN">PLATFORM_ADMIN</option>
                <option value="PLATFORM_OPERATOR">PLATFORM_OPERATOR</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Nova Senha (opcional)</label>
              <Input name="newPassword" type="password" minLength={6} placeholder="Manter atual" />
            </div>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={loading}>
                {loading ? "Salvando..." : "Salvar"}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setEditing(false)}>
                Cancelar
              </Button>
            </div>
            {error && <p className="sm:col-span-4 text-xs text-red-600">{error}</p>}
          </form>
        </td>
      </tr>
    );
  }

  return (
    <tr className="hover:bg-slate-50 transition-colors">
      <td className="px-6 py-4 font-medium text-slate-900">
        {user.name || "Sem Nome"} {isSelf && <span className="text-xs text-slate-400">(você)</span>}
      </td>
      <td className="px-6 py-4 text-slate-600">{user.email}</td>
      <td className="px-6 py-4">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${
            user.role === "PLATFORM_ADMIN"
              ? "bg-purple-50 text-purple-700 ring-purple-600/20"
              : "bg-blue-50 text-blue-700 ring-blue-600/20"
          }`}
        >
          {user.role}
        </span>
      </td>
      <td className="px-6 py-4 text-slate-500">
        {new Date(user.createdAt).toLocaleDateString("pt-BR")}
      </td>
      <td className="px-6 py-4 text-right space-x-3">
        {canManage && (
          <>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-blue-600 hover:text-blue-900 font-medium text-sm"
            >
              Editar
            </button>
            {!isSelf && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={loading}
                className="text-red-600 hover:text-red-800 font-medium text-sm"
              >
                Remover
              </button>
            )}
          </>
        )}
      </td>
    </tr>
  );
}

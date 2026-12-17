import { requirePlatformAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { Card } from "@/components/ui/card";
import { TeamMemberRow } from "@/components/admin/team-member-row";
import Link from "next/link";

export default async function AdminUsersPage() {
  const session = await requirePlatformAdmin();

  // Apenas usuários do nível SuperAdmin
  const users = await prisma.user.findMany({
    where: {
      role: { in: ["PLATFORM_ADMIN", "PLATFORM_OPERATOR"] },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });

  const canManage = session.user.role === "PLATFORM_ADMIN";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Equipe SuperAdmin</h1>
          <p className="mt-1 text-sm text-slate-500">
            Membros da equipe com acesso à administração global da plataforma.
          </p>
        </div>
        <Link
          href="/admin/users/new"
          className="rounded-xl bg-slate-900 px-4 py-2 text-center text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
        >
          + Adicionar Novo Usuário
        </Link>
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr className="border-b text-slate-500">
                <th className="px-6 py-4 font-medium">Nome</th>
                <th className="px-6 py-4 font-medium">E-mail</th>
                <th className="px-6 py-4 font-medium">Nível de Acesso</th>
                <th className="px-6 py-4 font-medium">Data de Cadastro</th>
                <th className="px-6 py-4 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {users.map((user) => (
                <TeamMemberRow
                  key={user.id}
                  user={{
                    ...user,
                    createdAt: user.createdAt.toISOString(),
                  }}
                  isSelf={user.id === session.user.id}
                  canManage={canManage}
                />
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

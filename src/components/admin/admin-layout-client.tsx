"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Store,
  Users,
  CreditCard,
  LogOut,
  LifeBuoy,
  DollarSign,
  Menu,
  X,
} from "lucide-react";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { cn } from "@/lib/utils";

const ADMIN_LINKS = [
  { href: "/admin", label: "Visão Geral", icon: LayoutDashboard },
  { href: "/admin/tenants", label: "Lojas (Tenants)", icon: Store },
  { href: "/admin/finance", label: "Financeiro", icon: DollarSign },
  { href: "/admin/users", label: "Equipe SuperAdmin", icon: Users },
  { href: "/admin/plans", label: "Planos", icon: CreditCard },
  { href: "/admin/support", label: "Suporte a Lojistas", icon: LifeBuoy },
];

export function AdminLayoutClient({
  user,
  children,
}: {
  user: { name?: string | null; role?: string | null };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full w-64 flex-col bg-slate-900 text-white">
      <div className="p-6 flex items-start justify-between">
        <div>
          <Image
            src="/vepix_logo_LP.png"
            alt="VePix Logo"
            width={150}
            height={54}
            priority
            className="h-[52px] w-auto mb-5 object-contain"
          />
          <h1 className="text-xl font-bold text-white tracking-tight">SuperAdmin</h1>
          <p className="text-xs text-slate-400 mt-0.5">Gestão da Plataforma</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto">
        {ADMIN_LINKS.map(({ href, label, icon: Icon }) => {
          const isActive =
            href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-xl transition-colors",
                isActive
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-300 hover:text-white hover:bg-slate-800"
              )}
            >
              <Icon className="h-5 w-5 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center gap-3 mb-4 px-2">
          <div className="h-8 w-8 shrink-0 rounded-full bg-slate-700 flex items-center justify-center font-bold">
            {user.name?.charAt(0) || "A"}
          </div>
          <div className="text-sm min-w-0">
            <p className="font-medium text-white truncate">{user.name}</p>
            <p className="text-xs text-slate-400 truncate">{user.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/admin-login" })}
          className="flex w-full items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg text-red-400 hover:text-red-300 hover:bg-slate-800 transition-colors"
        >
          <LogOut className="h-5 w-5" />
          Sair do Sistema
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 relative">
      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Desktop & Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 transform transition-transform duration-300 lg:relative lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 flex items-center justify-between lg:justify-end px-4 sm:px-8 shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Abrir menu SuperAdmin"
          >
            <Menu className="h-6 w-6" />
          </button>
          <NotificationBell />
        </header>
        <div className="p-4 sm:p-6 lg:p-8 flex-1 overflow-x-hidden">
          {children}
        </div>
      </main>
    </div>
  );
}

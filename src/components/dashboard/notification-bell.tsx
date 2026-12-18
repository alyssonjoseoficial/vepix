"use client";

import { useState, useEffect } from "react";
import { Bell, Check } from "lucide-react";
import { markNotificationAsRead, markAllAsRead } from "@/lib/actions/notifications";
import { useRouter, usePathname } from "next/navigation";

type Notification = {
  id: string;
  message: string;
  link?: string | null;
  read: boolean;
  createdAt: string | Date;
};

function resolveNotificationTarget(
  n: Notification,
  isAdminArea: boolean
): { href: string; badge: { label: string; className: string } } {
  const msg = n.message.toLowerCase();

  // Determina badge visual pelo link ou conteúdo
  const effectiveLink = n.link || "";
  if (effectiveLink.includes("custom-orders") || msg.includes("encomenda")) {
    return {
      href: n.link || (isAdminArea ? "/admin/tenants" : "/dashboard/custom-orders"),
      badge: { label: "Encomenda", className: "bg-amber-100 text-amber-800" },
    };
  }
  if (
    effectiveLink.includes("/orders") ||
    msg.includes("pedido") ||
    msg.includes("pagamento aprovado")
  ) {
    return {
      href: n.link || (isAdminArea ? "/admin/finance" : "/dashboard/orders"),
      badge: { label: "Pedido", className: "bg-emerald-100 text-emerald-800" },
    };
  }
  if (
    effectiveLink.includes("/support") ||
    msg.includes("chamado") ||
    msg.includes("suporte")
  ) {
    return {
      href: n.link || (isAdminArea ? "/admin/support" : "/dashboard/support"),
      badge: { label: "Suporte", className: "bg-blue-100 text-blue-800" },
    };
  }
  if (
    effectiveLink.includes("/billing") ||
    effectiveLink.includes("/finance") ||
    msg.includes("assinatura") ||
    msg.includes("plano") ||
    msg.includes("upgrade") ||
    msg.includes("webhook")
  ) {
    return {
      href: n.link || (isAdminArea ? "/admin/finance" : "/dashboard/billing"),
      badge: { label: "Assinatura", className: "bg-indigo-100 text-indigo-800" },
    };
  }

  return {
    href: n.link || (isAdminArea ? "/admin" : "/dashboard"),
    badge: { label: "Aviso", className: "bg-slate-100 text-slate-700" },
  };
}

export function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (res.ok && !cancelled) {
          const data = await res.json();
          if (Array.isArray(data.notifications)) {
            setNotifications(data.notifications);
          }
        }
      } catch {
        // Silencioso para não impactar a navegação
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();

    // Refresh leve a cada 60s apenas quando a aba estiver ativa
    const intervalId = setInterval(() => {
      if (document.visibilityState === "visible") {
        void load();
      }
    }, 60000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isAdminArea = pathname.startsWith("/admin");

  async function handleMarkAsRead(id: string) {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await markNotificationAsRead(id);
  }

  async function handleMarkAll() {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await markAllAsRead();
  }

  function handleNotificationClick(n: Notification) {
    if (!n.read) {
      void handleMarkAsRead(n.id);
    }
    setIsOpen(false);
    const { href } = resolveNotificationTarget(n, isAdminArea);
    router.push(href);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative text-slate-500 hover:text-slate-700 transition-colors p-2"
        aria-label="Notificações"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>
          <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-slate-50">
              <h3 className="font-bold text-slate-800 text-sm">Notificações</h3>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                >
                  Marcar todas lidas
                </button>
              )}
            </div>

            <div className="max-h-[400px] overflow-y-auto">
              {loading ? (
                <div className="p-4 text-center text-sm text-slate-500">Carregando...</div>
              ) : notifications.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  Nenhuma notificação no momento.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {notifications.map((n) => {
                    const { badge } = resolveNotificationTarget(n, isAdminArea);
                    return (
                      <div
                        key={n.id}
                        className={`p-4 transition hover:bg-slate-50 cursor-pointer ${
                          n.read ? "bg-white opacity-75" : "bg-blue-50/50"
                        }`}
                        onClick={() => handleNotificationClick(n)}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div className="space-y-1 min-w-0">
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                            <p
                              className={`text-sm leading-snug ${
                                n.read ? "text-slate-600" : "text-slate-900 font-medium"
                              }`}
                            >
                              {n.message}
                            </p>
                          </div>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleMarkAsRead(n.id);
                              }}
                              className="text-blue-500 hover:text-blue-700 flex-shrink-0 bg-white rounded-full p-1 shadow-sm border border-slate-200"
                              title="Marcar como lida"
                            >
                              <Check className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 mt-2 block">
                          {new Date(n.createdAt).toLocaleString("pt-BR")}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

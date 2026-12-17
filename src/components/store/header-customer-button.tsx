"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { User } from "lucide-react";

export function HeaderCustomerButton({ storeSlug }: { storeSlug: string }) {
  const [customerName, setCustomerName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/public/${storeSlug}/me`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled) {
          setCustomerName(data?.customer?.name || null);
        }
      } catch {
        // silencioso
      }
    };
    void load();

    const onAuthChange = () => void load();
    window.addEventListener("vepix-customer-auth-changed", onAuthChange);
    return () => {
      cancelled = true;
      window.removeEventListener("vepix-customer-auth-changed", onAuthChange);
    };
  }, [storeSlug]);

  const firstName = customerName ? customerName.split(" ")[0] : null;

  return (
    <Link
      href={firstName ? `/${storeSlug}/conta` : `/${storeSlug}/entrar`}
      title={firstName ? "Minha Conta e Meus Pedidos" : "Entrar ou Criar Conta"}
      className="flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3 sm:px-3.5 text-xs font-semibold text-white transition hover:bg-white/25"
    >
      <User className="h-4 w-4 shrink-0" />
      <span className="max-w-[85px] truncate">
        {firstName ? firstName : "Entrar"}
      </span>
    </Link>
  );
}

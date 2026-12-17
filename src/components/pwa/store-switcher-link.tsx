"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";

export const PWA_STORES_STORAGE_KEY = "vepix_scanned_stores_v1";

export interface SavedPwaStore {
  slug: string;
  name: string;
  logoUrl: string | null;
  primaryColor: string;
  scannedAt: number;
}

export function getSavedPwaStores(): SavedPwaStore[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PWA_STORES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePwaStore(store: Omit<SavedPwaStore, "scannedAt">): SavedPwaStore[] {
  if (typeof window === "undefined") return [];
  const current = getSavedPwaStores().filter((s) => s.slug !== store.slug);
  const next: SavedPwaStore[] = [
    { ...store, scannedAt: Date.now() },
    ...current,
  ].slice(0, 30);
  try {
    localStorage.setItem(PWA_STORES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function removePwaStore(slug: string): SavedPwaStore[] {
  if (typeof window === "undefined") return [];
  const next = getSavedPwaStores().filter((s) => s.slug !== slug);
  try {
    localStorage.setItem(PWA_STORES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

/**
 * Mostra atalho "Lojas" no header da vitrine apenas se o cliente tiver mais de 1 loja salva no PWA.
 */
export function StoreSwitcherLink() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const update = () => setCount(getSavedPwaStores().length);
    update();
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);

  if (count <= 1) return null;

  return (
    <Link
      href="/app"
      title="Trocar de loja"
      className="flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold text-white transition hover:bg-white/25"
    >
      <LayoutGrid className="h-4 w-4" />
      <span className="hidden sm:inline">Lojas ({count})</span>
    </Link>
  );
}

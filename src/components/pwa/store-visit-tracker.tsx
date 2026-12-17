"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { savePwaStore } from "./store-switcher-link";

/**
 * Registra a loja no dispositivo do cliente quando acessada via QR Code (?origem=qr)
 * ou quando aberta dentro do PWA instalado, permitindo a abertura direta (1 loja)
 * ou a lista inteligente de lojas (2+ lojas) ao abrir o App VePix.
 */
export function StoreVisitTracker({
  slug,
  name,
  logoUrl,
  primaryColor,
}: {
  slug: string;
  name: string;
  logoUrl: string | null;
  primaryColor: string;
}) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const origem = searchParams.get("origem");
    const isStandalone =
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true);

    if (origem === "qr" || origem === "pwa" || isStandalone) {
      savePwaStore({ slug, name, logoUrl, primaryColor });
      window.dispatchEvent(new Event("storage"));
    }
  }, [searchParams, slug, name, logoUrl, primaryColor]);

  return null;
}

"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone, X, Share } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "vepix_pwa_banner_dismissed_at";

export function InstallPwaBanner({
  variant = "store",
  storeName,
  primaryColor = "#2563eb",
}: {
  variant?: "landing" | "store";
  storeName?: string;
  primaryColor?: string;
}) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    const lastDismissed = localStorage.getItem(DISMISS_KEY);
    const recentlyDismissed = Boolean(
      lastDismissed && Date.now() - Number(lastDismissed) < 1000 * 60 * 60 * 24 * 3
    );

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDetected = /iphone|ipad|ipod/.test(ua) && !("MSStream" in window);

    queueMicrotask(() => {
      if (cancelled) return;
      setIsStandalone(standalone);
      if (recentlyDismissed) setDismissed(true);
      setIsIos(iosDetected);
    });

    if (standalone) {
      return () => {
        cancelled = true;
      };
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIos && variant === "store") {
    // Ainda exibe versão sutil de incentivo em navegadores que suportam instalação pelo menu
  }

  async function handleInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setDeferredPrompt(null);
        setDismissed(true);
      }
      return;
    }
    setShowIosGuide(true);
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  }

  if (variant === "landing") {
    return (
      <>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-blue-500/30 bg-gradient-to-r from-blue-950/90 via-slate-900 to-indigo-950/90 px-4 py-3 text-white shadow-lg">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 text-blue-300">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold">Instale o App VePix no seu celular</p>
                <p className="text-xs text-slate-300">
                  Acesse suas lojas favoritas escaneadas por QR Code em 1 toque, sem ocupar espaço.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={handleInstall}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow hover:bg-blue-500 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar App (PWA)
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Fechar aviso do App"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
        {showIosGuide && <IosGuideModal isIos={isIos} onClose={() => setShowIosGuide(false)} />}
      </>
    );
  }

  return (
    <>
      <div className="mx-auto max-w-7xl px-3 sm:px-6 pt-3">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
              style={{ backgroundColor: primaryColor }}
            >
              <Smartphone className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs sm:text-sm font-bold text-slate-900">
                Instale o App{storeName ? ` e acesse ${storeName} mais rápido` : ""}
              </p>
              <p className="hidden sm:block text-[11px] text-slate-500">
                App leve (PWA): abra direto da tela inicial do seu celular.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-90"
              style={{ backgroundColor: primaryColor }}
            >
              <Download className="h-3.5 w-3.5" />
              Baixar App
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Fechar"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      {showIosGuide && <IosGuideModal isIos={isIos} onClose={() => setShowIosGuide(false)} />}
    </>
  );
}

function IosGuideModal({ isIos, onClose }: { isIos: boolean; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-slate-900 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">Instalar App VePix</h3>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        {isIos ? (
          <ol className="space-y-2.5 text-sm text-slate-600 list-decimal pl-5">
            <li>
              Toque no ícone de <strong>Compartilhar</strong>{" "}
              <Share className="inline h-4 w-4 text-blue-600" /> na barra inferior do Safari.
            </li>
            <li>
              Role para baixo e toque em <strong>&ldquo;Adicionar à Tela de Início&rdquo;</strong>.
            </li>
            <li>
              Toque em <strong>Adicionar</strong> no canto superior direito. Pronto!
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-sm text-slate-600 list-decimal pl-5">
            <li>Toque no menu do navegador (três pontinhos no canto superior).</li>
            <li>
              Selecione <strong>&ldquo;Instalar aplicativo&rdquo;</strong> ou{" "}
              <strong>&ldquo;Adicionar à tela inicial&rdquo;</strong>.
            </li>
            <li>Confirme para abrir o VePix como aplicativo direto da tela inicial!</li>
          </ol>
        )}
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
        >
          Entendi
        </button>
      </div>
    </div>
  );
}

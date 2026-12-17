"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  getSavedPwaStores,
  removePwaStore,
  type SavedPwaStore,
} from "@/components/pwa/store-switcher-link";
import { QrCode, Store, Trash2, ArrowRight, Camera, X, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function extractSlugFromInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const url = new URL(trimmed);
      const firstSegment = url.pathname.split("/").filter(Boolean)[0];
      return firstSegment || null;
    }
  } catch {
    // continua como slug
  }
  const clean = trimmed.replace(/^\/+/, "").split(/[/?#]/)[0];
  return clean || null;
}

export default function PwaHubPage() {
  const router = useRouter();
  const [stores, setStores] = useState<SavedPwaStore[]>([]);
  const [ready, setReady] = useState(false);
  const [manualInput, setManualInput] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let cancelled = false;
    const saved = getSavedPwaStores();
    // Regra principal: se tiver exatamente 1 loja escaneada, abre a vitrine dela imediatamente!
    if (saved.length === 1) {
      router.replace(`/${saved[0].slug}?origem=pwa`);
      return;
    }
    queueMicrotask(() => {
      if (cancelled) return;
      setStores(saved);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  function stopScanner() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScannerOpen(false);
  }

  async function startScanner() {
    setScannerError(null);
    setScannerOpen(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
          };
        }
      ).BarcodeDetector;

      if (!BarcodeDetectorCtor) {
        setScannerError(
          "Seu navegador não suporta leitura automática de QR Code por dentro do app. Use a câmera nativa do celular para escanear o QR Code da loja ou digite o link abaixo."
        );
        return;
      }

      const detector = new BarcodeDetectorCtor({ formats: ["qr_code"] });
      const scanLoop = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0 && codes[0].rawValue) {
            const slug = extractSlugFromInput(codes[0].rawValue);
            if (slug) {
              stopScanner();
              router.push(`/${slug}?origem=qr`);
              return;
            }
          }
        } catch {
          // tenta no próximo frame
        }
        if (streamRef.current) {
          requestAnimationFrame(scanLoop);
        }
      };

      requestAnimationFrame(scanLoop);
    } catch {
      setScannerError(
        "Não foi possível acessar a câmera. Permita o uso da câmera ou digite o endereço da loja abaixo."
      );
    }
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  function handleOpenManual(e: React.FormEvent) {
    e.preventDefault();
    const slug = extractSlugFromInput(manualInput);
    if (!slug) return;
    router.push(`/${slug}?origem=qr`);
  }

  function handleRemove(slug: string) {
    const next = removePwaStore(slug);
    setStores(next);
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 text-white p-6">
        <Image
          src="/vepix_logo_LP.png"
          alt="VePix"
          width={160}
          height={56}
          priority
          className="h-12 w-auto object-contain mb-4 animate-pulse"
        />
        <p className="text-xs text-slate-400">Abrindo sua loja...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Header do App */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 px-4 py-4 backdrop-blur-md sticky top-0 z-20">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Image
              src="/vepix_logo_LP.png"
              alt="VePix"
              width={120}
              height={40}
              priority
              className="h-9 w-auto object-contain"
            />
          </div>
          <Button
            type="button"
            size="sm"
            onClick={startScanner}
            className="gap-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full px-4"
          >
            <QrCode className="h-4 w-4" />
            Escanear QR
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 space-y-6">
        {stores.length > 1 ? (
          <>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Suas Lojas</h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Escolha qual loja você deseja acessar agora.
              </p>
            </div>

            <div className="grid gap-3">
              {stores.map((store) => (
                <div
                  key={store.slug}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 hover:border-slate-700 transition"
                >
                  <Link
                    href={`/${store.slug}?origem=pwa`}
                    className="flex min-w-0 flex-1 items-center gap-3.5"
                  >
                    {store.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={store.logoUrl}
                        alt={store.name}
                        className="h-14 w-14 shrink-0 rounded-2xl bg-white object-cover p-0.5 ring-2 ring-white/10"
                      />
                    ) : (
                      <div
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold text-white"
                        style={{ backgroundColor: store.primaryColor || "#2563eb" }}
                      >
                        {store.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-white">{store.name}</h2>
                      <p className="text-xs text-slate-400">vepix.com.br/{store.slug}</p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      href={`/${store.slug}?origem=pwa`}
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-500 transition"
                      aria-label={`Abrir ${store.name}`}
                    >
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemove(store.slug)}
                      title="Remover da lista"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-8 text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600/20 text-blue-400">
              <Store className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">Bem-vindo ao App VePix</h1>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Escaneie o QR Code de uma loja VePix para adicioná-la aqui. Quando você tiver apenas uma loja escaneada, ela abrirá automaticamente!
            </p>
            <Button
              type="button"
              onClick={startScanner}
              size="lg"
              className="gap-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl"
            >
              <Camera className="h-5 w-5" />
              Escanear QR Code da Loja
            </Button>
          </div>
        )}

        {/* Entrada manual de loja */}
        <form
          onSubmit={handleOpenManual}
          className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3"
        >
          <p className="text-xs font-semibold text-slate-300">
            Ou acesse digitando o nome/link da loja:
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
              <Input
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Ex: minha-loja ou vepix.com.br/minha-loja"
                className="pl-9 bg-slate-950 border-slate-700 text-white placeholder:text-slate-500"
              />
            </div>
            <Button type="submit" className="bg-slate-800 hover:bg-slate-700 text-white">
              Abrir
            </Button>
          </div>
        </form>

        <div className="text-center pt-4">
          <Link href="/" className="text-xs text-slate-500 hover:text-slate-300 underline">
            Conhecer o VePix ou criar minha loja virtual
          </Link>
        </div>
      </main>

      {/* Modal do leitor de QR Code */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Aponte para o QR Code da Loja</h3>
              <button
                type="button"
                onClick={stopScanner}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-black">
              <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-8 rounded-2xl border-2 border-blue-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]" />
            </div>
            {scannerError && (
              <p className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-300">
                {scannerError}
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={stopScanner}
              className="w-full border-slate-700 text-slate-200 hover:bg-slate-800"
            >
              Fechar Câmera
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

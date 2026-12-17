"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Copy, Check, Share2, Printer, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export function StoreQrCodeCard({
  storeName,
  storeSlug,
  primaryColor = "#2563eb",
  compact = false,
}: {
  storeName: string;
  storeSlug: string;
  primaryColor?: string;
  compact?: boolean;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [storeUrl, setStoreUrl] = useState<string>(`https://vepix.com.br/${storeSlug}?origem=qr`);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const origin =
      typeof window !== "undefined" && !window.location.hostname.includes("localhost")
        ? window.location.origin
        : "https://vepix.com.br";
    const fullUrl = `${origin}/${storeSlug}?origem=qr`;

    QRCode.toDataURL(fullUrl, {
      width: 1024,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
      errorCorrectionLevel: "H",
    })
      .then((url) => {
        if (cancelled) return;
        setStoreUrl(fullUrl);
        setQrDataUrl(url);
      })
      .catch(console.error);

    return () => {
      cancelled = true;
    };
  }, [storeSlug]);

  function handleCopy() {
    navigator.clipboard?.writeText(storeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleDownloadQr() {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `qrcode-${storeSlug}.png`;
    link.click();
  }

  async function handleDownloadPoster() {
    if (!qrDataUrl) return;

    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1440;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Fundo branco
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Cabeçalho colorido com a cor da loja
    ctx.fillStyle = primaryColor || "#2563eb";
    ctx.fillRect(0, 0, canvas.width, 320);

    // Título da loja
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "bold 62px system-ui, -apple-system, sans-serif";
    ctx.fillText(storeName.slice(0, 26), canvas.width / 2, 155);

    ctx.font = "500 32px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillText("LOJA VIRTUAL OFICIAL", canvas.width / 2, 225);

    // Moldura do QR Code
    const qrImg = new window.Image();
    await new Promise<void>((resolve) => {
      qrImg.onload = () => resolve();
      qrImg.src = qrDataUrl;
    });

    const qrSize = 680;
    const qrX = (canvas.width - qrSize) / 2;
    const qrY = 390;

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 8;
    ctx.strokeRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

    // Chamada inferior
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 44px system-ui, -apple-system, sans-serif";
    ctx.fillText("Aponte a câmera do celular", canvas.width / 2, 1170);

    ctx.fillStyle = "#475569";
    ctx.font = "500 30px system-ui, -apple-system, sans-serif";
    ctx.fillText("Acesse nosso catálogo completo e compre online", canvas.width / 2, 1230);

    ctx.fillStyle = primaryColor || "#2563eb";
    ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(`vepix.com.br/${storeSlug}`, canvas.width / 2, 1320);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("Powered by VePix", canvas.width / 2, 1390);

    const posterUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = posterUrl;
    link.download = `cartaz-qrcode-${storeSlug}.png`;
    link.click();
  }

  const shareText = encodeURIComponent(
    `Confira nossa loja virtual *${storeName}*! Acesse pelo link: ${storeUrl}`
  );

  return (
    <div className={`flex flex-col ${compact ? "items-center gap-4" : "lg:flex-row items-center gap-8"}`}>
      {/* Preview visual do QR Code */}
      <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div
          className="mb-3 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white"
          style={{ backgroundColor: primaryColor }}
        >
          {storeName}
        </div>
        {qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt={`QR Code da loja ${storeName}`}
            className={`${compact ? "h-44 w-44" : "h-56 w-56 sm:h-64 sm:w-64"} rounded-xl border border-slate-100`}
          />
        ) : (
          <div className={`${compact ? "h-44 w-44" : "h-56 w-56"} animate-pulse rounded-xl bg-slate-100`} />
        )}
        <p className="mt-3 text-xs font-semibold text-slate-500">
          vepix.com.br/{storeSlug}
        </p>
      </div>

      {/* Ações */}
      <div className="flex-1 space-y-4 w-full">
        {!compact && (
          <div>
            <h2 className="text-lg font-bold text-slate-900">Link direto com rastreio de QR Code</h2>
            <p className="text-xs text-slate-500 mt-1">
              Quando o cliente escaneia este QR Code, a vitrine abre na hora e a loja fica salva automaticamente no App VePix (PWA) do celular dele.
            </p>
          </div>
        )}

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
          <input
            type="text"
            readOnly
            value={storeUrl}
            className="w-full min-w-0 bg-transparent px-2 text-xs sm:text-sm font-mono text-slate-700 focus:outline-none"
          />
          <Button type="button" size="sm" variant="secondary" onClick={handleCopy} className="shrink-0 gap-1.5">
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copiado" : "Copiar"}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Button type="button" onClick={handleDownloadQr} className="w-full gap-2">
            <Download className="h-4 w-4" />
            Baixar QR Code (PNG)
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleDownloadPoster}
            className="w-full gap-2"
          >
            <Printer className="h-4 w-4" />
            Baixar Cartaz de Balcão
          </Button>
          <a
            href={`https://wa.me/?text=${shareText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#25d366] px-4 text-sm font-semibold text-white hover:bg-[#1fb857] transition"
          >
            <Share2 className="h-4 w-4" />
            Compartilhar no WhatsApp
          </a>
          <a
            href={`/${storeSlug}?origem=qr`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <ExternalLink className="h-4 w-4" />
            Testar Vitrine
          </a>
        </div>
      </div>
    </div>
  );
}

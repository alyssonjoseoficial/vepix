"use client";

import { useState } from "react";
import { Label, Input } from "@/components/ui/input";
import { UploadDropzone } from "@/utils/uploadthing";
import { convertFilesToWebp } from "@/lib/image-optimizer";
import {
  Sparkles,
  ImageIcon,
  CheckCircle2,
  Ruler,
  Trash2,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";

interface BannerSettingsData {
  heroBannerMode?: string | null;
  heroBannerUrls?: unknown;
  heroBannerLink?: string | null;
  banner1Mode?: string | null;
  banner1Tag?: string | null;
  banner1Color?: string | null;
  banner1Title?: string | null;
  banner1Subtitle?: string | null;
  banner1ImageUrl?: string | null;
  banner2Mode?: string | null;
  banner2Tag?: string | null;
  banner2Color?: string | null;
  banner2Title?: string | null;
  banner2Subtitle?: string | null;
  banner2ImageUrl?: string | null;
}

export function BannerSettingsFields({ settings }: { settings: BannerSettingsData | null }) {
  const [heroMode, setHeroMode] = useState<"DEFAULT" | "CUSTOM">(
    settings?.heroBannerMode === "CUSTOM" ? "CUSTOM" : "DEFAULT"
  );
  const [heroUrls, setHeroUrls] = useState<string[]>(
    Array.isArray(settings?.heroBannerUrls) ? settings.heroBannerUrls.map(String) : []
  );
  const [b1Mode, setB1Mode] = useState(settings?.banner1Mode ?? "DYNAMIC");
  const [b2Mode, setB2Mode] = useState(settings?.banner2Mode ?? "DYNAMIC");

  function moveBanner(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= heroUrls.length) return;
    const next = [...heroUrls];
    [next[index], next[target]] = [next[target], next[index]];
    setHeroUrls(next);
  }

  return (
    <>
      {/* BANNER PRINCIPAL (MEGA OFERTAS / PERSONALIZADO MULTI-BANNER) */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 sm:p-5 mt-4 space-y-4">
        <div>
          <h3 className="font-bold text-indigo-950 text-base">
            Banner Principal (Área Grande de Destaque)
          </h3>
          <p className="text-xs text-indigo-800/80 mt-0.5">
            Escolha com 1 clique se prefere o banner automático de Mega Ofertas ou subir suas próprias artes inteiras (até 5 banners em carrossel) sem textos por cima.
          </p>
        </div>

        <input type="hidden" name="heroBannerMode" value={heroMode} />
        {heroUrls.map((url, idx) => (
          <input key={`hero-url-${idx}`} type="hidden" name="heroBannerUrls" value={url} />
        ))}

        {/* Seletor 1-clique com 2 cards visuais */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setHeroMode("DEFAULT")}
            className={`relative flex items-start gap-3 rounded-xl border-2 p-4 text-left transition ${
              heroMode === "DEFAULT"
                ? "border-indigo-600 bg-white shadow-sm ring-2 ring-indigo-600/15"
                : "border-slate-200 bg-white/70 hover:border-slate-300"
            }`}
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                heroMode === "DEFAULT"
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-sm text-slate-900">Padrão (Automático)</p>
                {heroMode === "DEFAULT" && (
                  <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0" />
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Exibe automaticamente o carrossel de Mega Ofertas com nome, preço e botão na cor da sua loja.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setHeroMode("CUSTOM")}
            className={`relative flex items-start gap-3 rounded-xl border-2 p-4 text-left transition ${
              heroMode === "CUSTOM"
                ? "border-indigo-600 bg-white shadow-sm ring-2 ring-indigo-600/15"
                : "border-slate-200 bg-white/70 hover:border-slate-300"
            }`}
          >
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                heroMode === "CUSTOM"
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <ImageIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-sm text-slate-900">Personalizado (Arte Inteira)</p>
                {heroMode === "CUSTOM" && (
                  <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0" />
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Envie de 1 a 5 artes prontas preenchendo 100% da área do banner, sem textos ou descrições por cima.
              </p>
            </div>
          </button>
        </div>

        {heroMode === "CUSTOM" && (
          <div className="space-y-4 rounded-xl border border-indigo-200 bg-white p-4">
            {/* Caixa de dimensões recomendadas */}
            <div className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-900">
              <Ruler className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">Dimensões ideais para cada arte caber perfeitamente:</p>
                <p>
                  <strong>1200 × 420 pixels</strong> (ou <strong>1600 × 560 px</strong> em alta definição — proporção horizontal ~2,85:1).
                  Você pode enviar <strong>até 5 banners</strong>: com 2 ou mais, eles giram automaticamente em carrossel!
                </p>
                <p className="text-blue-700/80">
                  Otimização automática para <strong>.webp</strong> leve antes do envio sem perda de qualidade.
                </p>
              </div>
            </div>

            {/* Lista de banners enviados */}
            {heroUrls.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-slate-600">
                  Banners enviados ({heroUrls.length}/5):
                </p>
                <div className="grid gap-3">
                  {heroUrls.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                    >
                      <div className="relative w-full aspect-[20/7]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Banner ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="absolute left-2 top-2 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                        Banner {idx + 1}
                      </div>
                      <div className="absolute right-2 top-2 flex items-center gap-1">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => moveBanner(idx, -1)}
                            title="Mover para antes"
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-slate-700 shadow hover:bg-white"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {idx < heroUrls.length - 1 && (
                          <button
                            type="button"
                            onClick={() => moveBanner(idx, 1)}
                            title="Mover para depois"
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-slate-700 shadow hover:bg-white"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setHeroUrls((prev) => prev.filter((_, i) => i !== idx))}
                          title="Remover banner"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-600 text-white shadow hover:bg-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Upload de mais banners (até 5) */}
            {heroUrls.length < 5 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/50">
                <UploadDropzone
                  endpoint="imageUploader"
                  onBeforeUploadBegin={(files) =>
                    convertFilesToWebp(files, { maxDimension: 1600, quality: 0.86 })
                  }
                  onClientUploadComplete={(res) => {
                    const uploaded = res.map((r) => r.ufsUrl || r.url);
                    setHeroUrls((prev) => [...prev, ...uploaded].slice(0, 5));
                  }}
                  onUploadError={(err: Error) => {
                    alert(`Erro ao enviar banner: ${err.message}`);
                  }}
                  config={{ mode: "auto" }}
                  className="ut-label:text-indigo-600 ut-button:bg-indigo-600 p-5"
                />
              </div>
            )}

            <div>
              <Label htmlFor="heroBannerLink">Link ao clicar no banner (Opcional)</Label>
              <Input
                id="heroBannerLink"
                name="heroBannerLink"
                defaultValue={settings?.heroBannerLink ?? ""}
                placeholder="Ex: /encomendas ou https://..."
                className="mt-1"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Lembre-se de clicar em <strong>Salvar Configurações</strong> ao final da página para aplicar os banners na vitrine.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Banner 1 */}
      <div className="grid gap-4 sm:grid-cols-2 bg-orange-50 p-4 rounded-xl border border-orange-200 mt-4">
        <div className="col-span-2 flex justify-between items-center">
          <h3 className="font-bold text-orange-800">Banner Superior (Ex: Frete Grátis / Cupom)</h3>
          <div className="w-48">
            <input type="hidden" name="banner1Mode" value={b1Mode} />
            <select 
              value={b1Mode} 
              onChange={(e) => setB1Mode(e.target.value)}
              className="flex h-10 w-full items-center justify-between rounded-md border border-orange-300 bg-white px-3 py-2 text-sm ring-offset-white focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="DYNAMIC">Textos e Cores</option>
              <option value="IMAGE">Imagem Fixa</option>
            </select>
          </div>
        </div>

        {b1Mode === "DYNAMIC" ? (
          <>
            <div>
              <Label htmlFor="banner1Tag">Tag (Etiqueta)</Label>
              <Input id="banner1Tag" name="banner1Tag" defaultValue={settings?.banner1Tag ?? "CUPONS"} />
            </div>
            <div>
              <Label htmlFor="banner1Color">Cor do Fundo</Label>
              <Input 
                id="banner1Color" 
                name="banner1Color" 
                type="color" 
                defaultValue={settings?.banner1Color?.startsWith('#') ? settings.banner1Color : "#ea580c"} 
              />
            </div>
            <div>
              <Label htmlFor="banner1Title">Título Principal</Label>
              <Input id="banner1Title" name="banner1Title" defaultValue={settings?.banner1Title ?? "Frete Grátis"} />
            </div>
            <div>
              <Label htmlFor="banner1Subtitle">Subtítulo</Label>
              <Input id="banner1Subtitle" name="banner1Subtitle" defaultValue={settings?.banner1Subtitle ?? "Confira condições"} />
            </div>
          </>
        ) : (
          <div className="col-span-2">
            <Label htmlFor="banner1Image">Enviar Imagem do Banner 1</Label>
            <div className="mt-2 flex items-center gap-4">
              {settings?.banner1ImageUrl && (
                <img src={settings.banner1ImageUrl} alt="Banner 1" className="h-16 w-32 rounded-md object-cover border border-orange-300" />
              )}
              <Input id="banner1Image" name="banner1Image" type="file" accept="image/*" className="max-w-xs bg-white" />
            </div>
            <p className="mt-1 text-xs text-orange-600">
              Tamanho recomendado: <strong>600x200 pixels</strong> (Proporção horizontal 3:1). Se enviada, a imagem substituirá os textos e cores do banner.
            </p>
          </div>
        )}
      </div>

      {/* Banner 2 */}
      <div className="grid gap-4 sm:grid-cols-2 bg-slate-800 p-4 rounded-xl border border-slate-700 mt-4 text-white">
        <div className="col-span-2 flex justify-between items-center">
          <h3 className="font-bold text-white">Banner Inferior (Ex: Novidades / Cashback)</h3>
          <div className="w-48 text-black">
            <input type="hidden" name="banner2Mode" value={b2Mode} />
            <select 
              value={b2Mode} 
              onChange={(e) => setB2Mode(e.target.value)}
              className="flex h-10 w-full items-center justify-between rounded-md border border-slate-600 bg-slate-700 text-white px-3 py-2 text-sm ring-offset-white focus:outline-none focus:ring-2 focus:ring-slate-950 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="DYNAMIC">Textos e Cores</option>
              <option value="IMAGE">Imagem Fixa</option>
            </select>
          </div>
        </div>

        {b2Mode === "DYNAMIC" ? (
          <>
            <div>
              <Label htmlFor="banner2Tag" className="text-slate-300">Tag (Etiqueta)</Label>
              <Input id="banner2Tag" name="banner2Tag" className="text-black" defaultValue={settings?.banner2Tag ?? "NOVIDADE"} />
            </div>
            <div>
              <Label htmlFor="banner2Color" className="text-slate-300">Cor do Fundo</Label>
              <Input 
                id="banner2Color" 
                name="banner2Color" 
                type="color" 
                className="text-black" 
                defaultValue={settings?.banner2Color?.startsWith('#') ? settings.banner2Color : "#0f172a"} 
              />
            </div>
            <div>
              <Label htmlFor="banner2Title" className="text-slate-300">Título Principal</Label>
              <Input id="banner2Title" name="banner2Title" className="text-black" defaultValue={settings?.banner2Title ?? "Cashback"} />
            </div>
            <div>
              <Label htmlFor="banner2Subtitle" className="text-slate-300">Subtítulo</Label>
              <Input id="banner2Subtitle" name="banner2Subtitle" className="text-black" defaultValue={settings?.banner2Subtitle ?? "Em todas as compras"} />
            </div>
          </>
        ) : (
          <div className="col-span-2">
            <Label htmlFor="banner2Image" className="text-slate-300">Enviar Imagem do Banner 2</Label>
            <div className="mt-2 flex items-center gap-4">
              {settings?.banner2ImageUrl && (
                <img src={settings.banner2ImageUrl} alt="Banner 2" className="h-16 w-32 rounded-md object-cover border border-slate-600" />
              )}
              <Input id="banner2Image" name="banner2Image" type="file" accept="image/*" className="max-w-xs text-black bg-slate-100" />
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Tamanho recomendado: <strong>600x200 pixels</strong> (Proporção horizontal 3:1). Se enviada, a imagem substituirá os textos e cores do banner.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

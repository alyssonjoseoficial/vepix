"use client";

export interface WebpConvertOptions {
  maxDimension?: number;
  quality?: number;
}

/**
 * Converte automaticamente qualquer arquivo de imagem no navegador para .webp
 * redimensionando para no máximo `maxDimension` px sem perder qualidade visual.
 */
export async function convertFileToWebp(
  file: File,
  options: WebpConvertOptions = {}
): Promise<File> {
  const { maxDimension = 1280, quality = 0.84 } = options;

  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
    return file;
  }

  // Se já for .webp e for bem leve (< 180 KB), mantém direto
  if (file.type === "image/webp" && file.size <= 180 * 1024) {
    return file;
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Falha ao carregar imagem"));
        el.src = objectUrl;
      });

      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, width, height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality)
      );

      if (!blob || blob.type !== "image/webp") {
        return file;
      }

      const baseName = file.name.replace(/\.[^.]+$/, "") || "imagem";
      return new File([blob], `${baseName}.webp`, {
        type: "image/webp",
        lastModified: Date.now(),
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

export async function convertFilesToWebp(
  files: File[],
  options: WebpConvertOptions = {}
): Promise<File[]> {
  return Promise.all(files.map((file) => convertFileToWebp(file, options)));
}

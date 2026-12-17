import sharp from "sharp";

export interface ServerWebpOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

/**
 * Converte um Buffer de imagem no servidor para formato .webp otimizado
 * retornando Data URI `data:image/webp;base64,...` leve e sem perda perceptível de qualidade.
 */
export async function convertBufferToWebpDataUri(
  buffer: Buffer,
  fallbackMime: string,
  options: ServerWebpOptions = {}
): Promise<string> {
  const { maxWidth = 1280, maxHeight = 1280, quality = 84 } = options;

  try {
    const webpBuffer = await sharp(buffer)
      .rotate()
      .resize({
        width: maxWidth,
        height: maxHeight,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality, effort: 4 })
      .toBuffer();

    return `data:image/webp;base64,${webpBuffer.toString("base64")}`;
  } catch {
    const mime = fallbackMime || "image/png";
    return `data:${mime};base64,${buffer.toString("base64")}`;
  }
}

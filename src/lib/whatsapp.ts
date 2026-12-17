/**
 * Normaliza um número de telefone/WhatsApp brasileiro para uso em links wa.me.
 * Remove caracteres não numéricos e adiciona DDI 55 quando o usuário digita apenas DDD + número.
 */
export function normalizeWhatsappNumber(raw?: string | null): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length >= 12 && digits.startsWith("55")) {
    return digits;
  }
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

export function buildWhatsappUrl(phone: string | null | undefined, message?: string): string | null {
  const normalized = normalizeWhatsappNumber(phone);
  if (!normalized) return null;
  const base = `https://wa.me/${normalized}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

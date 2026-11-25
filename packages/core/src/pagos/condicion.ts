/**
 * Días de plazo que indica la condición de pago impresa; 0 es contado. `null` si el texto no lo
 * dice con claridad (sin número ni "contado", o con más de un número, como "30/60 días").
 */
export function plazoDesdeCondicion(texto: unknown): number | null {
  if (typeof texto !== "string") return null;
  const limpio = texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const numeros = limpio.match(/\d+/g) ?? [];
  if (numeros.length === 0) return /\b(?:contado|efectivo)\b/.test(limpio) ? 0 : null;
  const conDias = /(\d+)\s*dias?\b/.exec(limpio);
  if (numeros.length > 1 || !conDias) return null;
  const dias = Number(conDias[1]);
  return dias <= 365 ? dias : null;
}

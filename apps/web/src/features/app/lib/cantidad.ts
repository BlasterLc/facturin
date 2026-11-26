/**
 * Convierte lo que la persona escribió en una cantidad entera entre 0 y `maximo` (sin tope si es
 * `null`). Acepta coma o punto decimal y descarta los decimales. Devuelve `null` si no hay número.
 */
export function parsearCantidad(texto: string, maximo: number | null): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (limpio === "") return null;
  const valor = Number(limpio);
  if (!Number.isFinite(valor)) return null;
  const entero = Math.max(0, Math.trunc(valor));
  return maximo === null ? entero : Math.min(entero, maximo);
}

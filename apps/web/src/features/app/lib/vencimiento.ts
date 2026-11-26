const DIA_MS = 24 * 60 * 60 * 1000;

function utc(fecha: string): number {
  const [a, m, d] = fecha.split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

/** Días corridos de `hoy` a `vencimiento` (`aaaa-mm-dd`); negativo si ya venció. */
export function diasHasta(vencimiento: string, hoy: string): number {
  return Math.round((utc(vencimiento) - utc(hoy)) / DIA_MS);
}

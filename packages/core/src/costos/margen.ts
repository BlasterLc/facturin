const FACTOR_IVA = 1.19;

export function margenPct(costo: number, precioVentaConIva: number): number | null {
  if (!(costo > 0) || !(precioVentaConIva > 0)) return null;
  const ventaNeta = precioVentaConIva / FACTOR_IVA;
  return Math.round((1 - costo / ventaNeta) * 1000) / 10;
}

export function sugerirPrecioVenta(costo: number, margenObjetivoPct: number): number | null {
  if (!(costo > 0) || !(margenObjetivoPct >= 0 && margenObjetivoPct <= 95)) return null;
  const ventaNeta = costo / (1 - margenObjetivoPct / 100);
  return Math.ceil((ventaNeta * FACTOR_IVA) / 10 - 1e-9) * 10;
}

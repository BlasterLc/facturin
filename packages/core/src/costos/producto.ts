import type { ItemDocumento } from "../tipos";

export function normalizarDescripcion(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function claveProducto(rutEmisor: string | null, item: ItemDocumento): string | null {
  if (!rutEmisor) return null;
  const codigo = item.codigo?.trim().toLowerCase();
  if (codigo) return `${rutEmisor}|c:${codigo}`;
  const descripcion = normalizarDescripcion(item.descripcion ?? "");
  return descripcion ? `${rutEmisor}|d:${descripcion}` : null;
}

export function costoUnitario(item: ItemDocumento): number | null {
  const impuesto = item.impuestoEspecifico ?? 0;
  let costo: number | null = null;
  if (item.cantidad !== null && item.netoLinea !== null) {
    if (item.cantidad <= 0 || item.netoLinea <= 0) return null;
    costo = (item.netoLinea + impuesto) / item.cantidad;
  } else if (item.precioUnitario !== null) {
    if (impuesto === 0) costo = item.precioUnitario;
    // El impuesto específico es del total de la línea: sin cantidad no se puede repartir por unidad.
    else if (item.cantidad !== null && item.cantidad > 0) costo = item.precioUnitario + impuesto / item.cantidad;
  }
  if (costo === null || !Number.isFinite(costo)) return null;
  const redondeado = Math.round(costo);
  return redondeado > 0 ? redondeado : null;
}

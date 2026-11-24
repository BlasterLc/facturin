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
  let costo: number | null = null;
  if (item.cantidad !== null && item.netoLinea !== null) {
    if (item.cantidad <= 0) return null;
    costo = (item.netoLinea + (item.impuestoEspecifico ?? 0)) / item.cantidad;
  } else if (item.precioUnitario !== null) {
    costo = item.precioUnitario;
  }
  if (costo === null || !Number.isFinite(costo)) return null;
  const redondeado = Math.round(costo);
  return redondeado > 0 ? redondeado : null;
}

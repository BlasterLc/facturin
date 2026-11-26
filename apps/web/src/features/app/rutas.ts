export const RUTA_ESCANEAR = "/inicio";
export const RUTA_HISTORIAL = "/historial";
export const RUTA_PAGOS = "/pagos";

export function rutaDetalle(id: string): string {
  return `/historial/detalle?id=${encodeURIComponent(id)}`;
}

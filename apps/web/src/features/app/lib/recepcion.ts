import type { RegistroDocumento } from "@facturin/core";

export type EstadoRecepcion = "por-recibir" | "con-faltantes" | "recibida";

/** `null` si el documento no es una factura: las boletas no pasan por recepción. */
export function estadoRecepcion(registro: RegistroDocumento): EstadoRecepcion | null {
  if (registro.documento.tipoDocumento !== "factura") return null;
  if (!registro.recepcion) return "por-recibir";
  return registro.recepcion.diferencias.length > 0 ? "con-faltantes" : "recibida";
}

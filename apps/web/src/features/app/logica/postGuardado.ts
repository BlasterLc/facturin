import type { RegistroDocumento } from "@facturin/core";

export type PasoPostGuardado = "resultado" | "recepcion" | "pago" | "cierre";

/** Primer paso tras guardar: las facturas (o aún sin registro) parten por el resultado; el resto, al cierre. */
export function pasoInicial(registro: RegistroDocumento | null): "resultado" | "cierre" {
  return registro === null || registro.documento.tipoDocumento === "factura" ? "resultado" : "cierre";
}

/**
 * Paso a mostrar: si el registro llega después y no es factura, se salta al cierre aunque
 * ya se hubiera partido por el resultado.
 */
export function pasoVigente(paso: PasoPostGuardado, registro: RegistroDocumento | null): PasoPostGuardado {
  if (paso !== "cierre" && registro !== null && registro.documento.tipoDocumento !== "factura") return "cierre";
  return paso;
}

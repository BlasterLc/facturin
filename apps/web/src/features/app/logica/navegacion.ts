import type { EstadoFlujo } from "@facturin/core";
import { RUTA_ESCANEAR } from "../rutas";

/** Al ir a Escanear se limpia lo ya terminado; una lectura o revisión en curso se conserva. */
export function empiezaDeCeroAlIrAEscanear(fase: EstadoFlujo["fase"]): boolean {
  return fase === "guardado" || fase === "manual" || fase === "error";
}

/** La app instalada no tiene motivo para volver a la portada. */
export function destinoMarca(comoApp: boolean): string {
  return comoApp ? RUTA_ESCANEAR : "/";
}

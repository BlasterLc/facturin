import type { EstadoIALocal } from "../../../lib/estadoIALocal";

/** Avisar que falta internet: no hay conexión y este equipo no lee por su cuenta. */
export function faltaInternetParaLeer(enLinea: boolean, local: EstadoIALocal | null): boolean {
  return !enLinea && local !== null && local !== "activa";
}

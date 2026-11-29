import type { EstadoIALocal } from "../../../lib/estadoIALocal";
import type { Textos } from "../idiomas";

/** Solo se ofrece activar la lectura en el equipo cuando es posible y aún no se ha pedido. */
export function puedeActivarse(estado: EstadoIALocal | null): boolean {
  return estado === "falta-activar";
}

/** Texto de la pantalla "no se leyó": el consejo sobre la foto solo sirve si el equipo puede leer. */
export function textoNoLeido(estado: EstadoIALocal | null, t: Textos): string {
  switch (estado) {
    case "activa":
      return t.cierres.noLeidoTexto;
    case "falta-activar":
      return t.cierres.noLeidoSinActivar;
    case "descargando":
      return t.cierres.noLeidoDescargando;
    default:
      return t.cierres.noLeidoSinIa;
  }
}

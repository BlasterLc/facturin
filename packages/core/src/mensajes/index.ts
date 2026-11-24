import { en } from "./en";
import { es } from "./es";

export type Idioma = "en" | "es";

const catalogos: Record<Idioma, Record<string, string>> = { en, es };

/** Texto para el usuario de un hallazgo, alerta o sugerencia, según el idioma. Un código desconocido devuelve el propio código. */
export function mensajeDe(
  hallazgo: { codigo: string; datos?: Record<string, string | number> },
  idioma: Idioma,
): string {
  const plantilla = catalogos[idioma][hallazgo.codigo];
  if (!plantilla) return hallazgo.codigo;
  return plantilla.replace(/\{(\w+)\}/g, (marcador, nombre: string) => {
    const valor = hallazgo.datos?.[nombre];
    return valor === undefined ? marcador : String(valor);
  });
}

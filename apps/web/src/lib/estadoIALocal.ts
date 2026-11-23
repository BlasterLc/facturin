export type EstadoIALocal = "activa" | "falta-activar" | "descargando" | "no-disponible" | "no-soportado";

export interface ResumenIALocal {
  estado: EstadoIALocal;
  texto: string;
  puedeActivar: boolean;
}

const TEXTO_NUBE =
  "Este equipo no tiene IA local: los documentos se leerán en la nube, siempre con tu permiso.";

/**
 * Traduce el valor de `LanguageModel.availability()` de Chrome al estado que muestra la app.
 * `undefined` significa que el navegador no tiene la API; cualquier valor desconocido
 * se trata igual, sin lanzar.
 */
export function estadoIALocal(availability: string | undefined): ResumenIALocal {
  switch (availability) {
    case "available":
      return { estado: "activa", texto: "IA local activa", puedeActivar: false };
    case "downloadable":
      return { estado: "falta-activar", texto: "IA local disponible, falta activarla", puedeActivar: true };
    case "downloading":
      return { estado: "descargando", texto: "Descargando el modelo", puedeActivar: true };
    case "unavailable":
      return { estado: "no-disponible", texto: TEXTO_NUBE, puedeActivar: false };
    default:
      return { estado: "no-soportado", texto: TEXTO_NUBE, puedeActivar: false };
  }
}

import type { Idioma } from "@facturin/core";

const CLAVE = "facturin.idioma";

const oyentes = new Set<() => void>();

/** Avisa cada vez que se fija el idioma; devuelve la función para dejar de escuchar. */
export function suscribirIdioma(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => {
    oyentes.delete(avisar);
  };
}

export function obtenerIdioma(): Idioma {
  try {
    const guardado = globalThis.localStorage?.getItem(CLAVE);
    return guardado === "es" || guardado === "en" ? guardado : "en";
  } catch {
    return "en";
  }
}

export function fijarIdioma(idioma: Idioma): void {
  try {
    globalThis.localStorage?.setItem(CLAVE, idioma);
  } catch {
    // Sin almacenamiento disponible la preferencia no se guarda; la interfaz sigue funcionando.
  }
  oyentes.forEach((avisar) => avisar());
}

import { mensajeDe } from "@facturin/core";

type Idioma = Parameters<typeof mensajeDe>[1];

/**
 * Texto de un hallazgo. Los guardados antes de que existieran `datos` dejarían marcadores
 * como `{esperado}` sin rellenar: en ese caso se usa el `mensaje` que traían.
 */
export function textoHallazgo(h: { codigo: string; mensaje?: string; datos?: Record<string, string | number> }, idioma: Idioma): string {
  const texto = mensajeDe(h, idioma);
  return h.mensaje && /\{\w+\}/.test(texto) ? h.mensaje : texto;
}

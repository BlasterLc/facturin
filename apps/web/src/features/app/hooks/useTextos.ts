"use client";

import { textosDe } from "../idiomas";
import { useIdioma } from "./useIdioma";

/** `t` trae los textos en el idioma elegido. */
export function useTextos() {
  const { idioma, cambiar } = useIdioma();
  return { t: textosDe(idioma), idioma, cambiar };
}

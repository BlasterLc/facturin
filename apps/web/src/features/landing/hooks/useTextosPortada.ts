"use client";

import { useIdioma } from "../../app/hooks/useIdioma";
import { textosPortadaDe } from "../idiomas";

/** Los textos de la portada en el idioma elegido en toda la app (inglés por defecto). */
export function useTextosPortada() {
  const { idioma, cambiar } = useIdioma();
  return { t: textosPortadaDe(idioma), idioma, cambiar };
}

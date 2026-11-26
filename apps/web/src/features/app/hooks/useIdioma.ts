"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Idioma } from "@facturin/core";
import { fijarIdioma, obtenerIdioma, suscribirIdioma } from "../../../lib/idioma";

const IDIOMA_AL_COMPILAR: Idioma = "en";

/** El idioma elegido (inglés por defecto) y cómo cambiarlo; todas las pantallas se enteran. */
export function useIdioma(): { idioma: Idioma; cambiar: (idioma: Idioma) => void } {
  const idioma = useSyncExternalStore(suscribirIdioma, obtenerIdioma, () => IDIOMA_AL_COMPILAR);

  useEffect(() => {
    document.documentElement.lang = idioma;
  }, [idioma]);

  return { idioma, cambiar: fijarIdioma };
}

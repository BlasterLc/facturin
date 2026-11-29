"use client";

import { useCallback } from "react";
import { obtenerControlador } from "../../../lib/controlador";
import { empiezaDeCeroAlIrAEscanear } from "../logica/navegacion";

/** Acción para los enlaces que llevan a Escanear: deja la pantalla lista para otro documento. */
export function useIrAEscanear(): () => void {
  return useCallback(() => {
    try {
      const { controlador } = obtenerControlador();
      if (empiezaDeCeroAlIrAEscanear(controlador.estado().fase)) controlador.reiniciar();
    } catch {
      // Sin controlador no hay nada que limpiar; Escanear muestra el motivo.
    }
  }, []);
}

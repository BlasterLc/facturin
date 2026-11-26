"use client";

import { useCallback } from "react";
import type { RegistroDocumento } from "@facturin/core";
import { descargarExcel } from "../../../lib/excel";
import { useAccion } from "./useAccion";
import { useIdioma } from "./useIdioma";

/** Descarga los registros como `.xlsx` en el idioma de la pantalla; si falla, ofrece el CSV. */
export function useExportarExcel() {
  const { ocupado, fallo, ejecutar } = useAccion();
  const { idioma } = useIdioma();
  const exportar = useCallback(
    (registros: RegistroDocumento[], nombre?: string) => ejecutar(() => descargarExcel(registros, nombre, idioma)),
    [ejecutar, idioma],
  );
  return { exportar, generando: ocupado, fallo };
}

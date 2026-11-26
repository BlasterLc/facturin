"use client";

import { useCallback } from "react";
import type { RegistroDocumento } from "@facturin/core";
import { descargarExcel } from "../../../lib/excel";
import { useAccion } from "./useAccion";

/** Descarga los registros como `.xlsx`; si falla, ofrece el CSV. */
export function useExportarExcel() {
  const { ocupado, fallo, ejecutar } = useAccion();
  const exportar = useCallback(
    (registros: RegistroDocumento[], nombre?: string) => ejecutar(() => descargarExcel(registros, nombre)),
    [ejecutar],
  );
  return { exportar, generando: ocupado, fallo };
}

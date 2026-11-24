"use client";

import { useCallback, useEffect, useState } from "react";
import type { OrigenRegistro } from "@facturin/core";
import { obtenerRepositorio } from "../../../lib/controlador";

/** Documentos guardados por procedencia; `null` mientras se consulta o si el almacenamiento falla. */
export function useConteo(): { conteo: Record<OrigenRegistro, number> | null; recargar: () => void } {
  const [conteo, setConteo] = useState<Record<OrigenRegistro, number> | null>(null);

  const recargar = useCallback(() => {
    obtenerRepositorio()
      .contarPorProcedencia()
      .then(setConteo, () => setConteo(null));
  }, []);

  useEffect(recargar, [recargar]);

  return { conteo, recargar };
}

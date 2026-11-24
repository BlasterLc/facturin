"use client";

import { useCallback, useEffect, useState } from "react";
import { activarIALocal, disponibilidadIALocal } from "@facturin/core/firebase";
import { estadoIALocal, type ResumenIALocal } from "../../../lib/estadoIALocal";

/** Estado de la lectura en el equipo (Gemini Nano en Chrome) y la acción para activarla. */
export function useIALocal(): {
  resumen: ResumenIALocal | null;
  porcentaje: number | null;
  error: string | null;
  activar: () => Promise<void>;
} {
  const [disponibilidad, setDisponibilidad] = useState<string | undefined>(undefined);
  const [consultado, setConsultado] = useState(false);
  const [progreso, setProgreso] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const actualizar = useCallback(async () => {
    try {
      setDisponibilidad(await disponibilidadIALocal());
    } catch {
      setDisponibilidad(undefined);
    }
    setConsultado(true);
  }, []);

  useEffect(() => {
    void actualizar();
  }, [actualizar]);

  const activar = useCallback(async () => {
    setError(null);
    setProgreso(0);
    setDisponibilidad("downloading");
    try {
      await activarIALocal((fraccion) => setProgreso(fraccion));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setProgreso(null);
      await actualizar();
    }
  }, [actualizar]);

  return {
    resumen: consultado ? estadoIALocal(disponibilidad) : null,
    porcentaje: progreso === null ? null : Math.round(progreso * 100),
    error,
    activar,
  };
}

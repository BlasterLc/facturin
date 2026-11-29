"use client";

import { useEffect, useSyncExternalStore } from "react";
import { activarIALocal, disponibilidadIALocal } from "@facturin/core/firebase";
import { crearAlmacenIALocal, ESTADO_INICIAL_IA_LOCAL } from "../../../lib/almacenIALocal";
import { estadoIALocal, type ResumenIALocal } from "../../../lib/estadoIALocal";

const almacen = crearAlmacenIALocal({ consultar: disponibilidadIALocal, activar: activarIALocal });

/** Estado de la lectura en el equipo (Gemini Nano en Chrome) y la acción para activarla. */
export function useIALocal(): {
  resumen: ResumenIALocal | null;
  porcentaje: number | null;
  error: string | null;
  activar: () => Promise<void>;
} {
  const { disponibilidad, consultado, progreso, error } = useSyncExternalStore(
    almacen.suscribirse,
    almacen.estado,
    () => ESTADO_INICIAL_IA_LOCAL,
  );

  useEffect(() => {
    void almacen.actualizar();
  }, []);

  return {
    resumen: consultado ? estadoIALocal(disponibilidad) : null,
    porcentaje: progreso === null ? null : Math.round(progreso * 100),
    error,
    activar: almacen.activar,
  };
}

"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Una acción que guarda: mientras corre ignora nuevas llamadas. `ejecutar` entrega `true`
 * si terminó bien; si falla, `fallo` queda en `true` y se puede volver a intentar.
 */
export function useAccion() {
  const enCurso = useRef(false);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState(false);

  const ejecutar = useCallback(async (accion: () => Promise<unknown>): Promise<boolean> => {
    if (enCurso.current) return false;
    enCurso.current = true;
    setOcupado(true);
    setFallo(false);
    try {
      await accion();
      return true;
    } catch {
      setFallo(true);
      return false;
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }, []);

  return { ocupado, fallo, ejecutar };
}

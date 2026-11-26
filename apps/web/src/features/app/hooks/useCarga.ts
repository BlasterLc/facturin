"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Ejecuta `cargar` al montar, cuando cambia y al llamar `recargar`. `cargar` debe venir de
 * `useCallback`; con `null` no hace nada. Al recargar se conservan los datos anteriores.
 */
export function useCarga<T>(cargar: (() => Promise<T>) | null) {
  const [version, setVersion] = useState(0);
  const [estado, setEstado] = useState<{ origen: unknown; datos?: T; fallo: boolean }>({ origen: null, fallo: false });

  useEffect(() => {
    if (!cargar) return;
    let vigente = true;
    cargar().then(
      (datos) => vigente && setEstado({ origen: cargar, datos, fallo: false }),
      () => vigente && setEstado((e) => ({ origen: cargar, datos: e.origen === cargar ? e.datos : undefined, fallo: true })),
    );
    return () => {
      vigente = false;
    };
  }, [cargar, version]);

  const propio = estado.origen === cargar;
  return {
    /** `undefined` mientras no hay datos. */
    datos: propio ? estado.datos : undefined,
    cargando: cargar !== null && !propio,
    falloCargar: propio && estado.fallo,
    recargar: useCallback(() => setVersion((v) => v + 1), []),
  };
}

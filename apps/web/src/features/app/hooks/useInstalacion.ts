"use client";

import { useSyncExternalStore } from "react";
import { instalacionDelNavegador, type EstadoInstalacion } from "../../../lib/instalacion";

/** Qué ofrecer para instalar la app y la acción del botón. */
export function useInstalacion(): { estado: EstadoInstalacion; instalar: () => void } {
  const estado = useSyncExternalStore<EstadoInstalacion>(
    (avisar) => instalacionDelNavegador()?.suscribir(avisar) ?? (() => {}),
    () => instalacionDelNavegador()?.estado() ?? "nada",
    () => "nada",
  );
  return { estado, instalar: () => void instalacionDelNavegador()?.instalar() };
}

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ControladorFlujo, EstadoFlujo } from "@facturin/core";
import { obtenerControlador } from "../../../lib/controlador";

const ESTADO_INICIAL: EstadoFlujo = { fase: "inicio" };

/** El controlador del flujo y su fase actual; `error` trae el motivo si no se pudo crear. */
export function useFlujo(): { controlador: ControladorFlujo | null; estado: EstadoFlujo; error: string | null } {
  const [controlador, setControlador] = useState<ControladorFlujo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setControlador(obtenerControlador().controlador);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const estado = useSyncExternalStore(
    (avisar) => (controlador ? controlador.suscribirse(avisar) : () => {}),
    () => (controlador ? controlador.estado() : ESTADO_INICIAL),
    () => ESTADO_INICIAL,
  );

  return { controlador, estado, error };
}

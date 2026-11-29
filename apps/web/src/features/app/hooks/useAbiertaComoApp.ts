"use client";

import { useSyncExternalStore } from "react";
import { instalacionDelNavegador } from "../../../lib/instalacion";

/** Si Facturín está abierta como app instalada y no en una pestaña. */
export function useAbiertaComoApp(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => instalacionDelNavegador()?.abiertaComoApp() ?? false,
    () => false,
  );
}

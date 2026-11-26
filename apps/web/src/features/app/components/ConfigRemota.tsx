"use client";

import { useEffect } from "react";
import { cargarConfigRemota } from "../../../lib/configRemota";

/** Carga la configuración remota al abrir la app, sin bloquear la pantalla. */
export function ConfigRemota() {
  useEffect(() => {
    void cargarConfigRemota();
  }, []);
  return null;
}

"use client";

import { useCallback } from "react";
import { fechaLocal } from "@facturin/core";
import { obtenerRepositorio } from "../../../lib/controlador";
import { avisosDe } from "../logica/avisos";
import { useCarga } from "./useCarga";

/** Los avisos de la pestaña Escanear: facturas por recibir y pagos urgentes. */
export function useAvisos() {
  const cargar = useCallback(async () => avisosDe(await obtenerRepositorio().listar(), fechaLocal(new Date())), []);
  const { datos, cargando, falloCargar, recargar } = useCarga(cargar);
  return { avisos: datos ?? null, cargando, falloCargar, recargar };
}

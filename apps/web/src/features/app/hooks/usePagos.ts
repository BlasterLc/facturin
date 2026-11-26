"use client";

import { useCallback } from "react";
import { fechaLocal } from "@facturin/core";
import { obtenerRepositorio } from "../../../lib/controlador";
import { cargarPagos, deshacerPago, marcarPagada } from "../logica/pagos";
import { useAccion } from "./useAccion";
import { useCarga } from "./useCarga";

/** La pestaña Pagos: grupos por vencimiento, totales, marcar pagada y deshacer. */
export function usePagos() {
  const cargar = useCallback(() => cargarPagos(obtenerRepositorio(), fechaLocal(new Date())), []);
  const { datos, cargando, falloCargar, recargar } = useCarga(cargar);
  const { ocupado, fallo, ejecutar } = useAccion();

  const cambiar = async (accion: () => Promise<void>) => {
    const guardado = await ejecutar(accion);
    if (guardado) recargar();
    return guardado;
  };

  return {
    pagos: datos ?? null,
    cargando,
    falloCargar,
    recargar,
    marcarPagada: (id: string) => cambiar(() => marcarPagada(id, obtenerRepositorio(), new Date())),
    deshacer: (id: string) => cambiar(() => deshacerPago(id, obtenerRepositorio())),
    guardando: ocupado,
    falloGuardar: fallo,
  };
}

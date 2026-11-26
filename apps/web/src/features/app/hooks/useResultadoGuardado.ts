"use client";

import { useCallback } from "react";
import { cargarConfigRemota } from "../../../lib/configRemota";
import { obtenerPrecios, obtenerRepositorio } from "../../../lib/controlador";
import { cargarResultadoGuardado } from "../logica/resultadoGuardado";
import { useAccion } from "./useAccion";
import { useCarga } from "./useCarga";

/** Alzas, margen, precio sugerido y factura repetida del documento recién guardado. */
export function useResultadoGuardado(id: string | null) {
  const cargar = useCallback(
    async () =>
      cargarResultadoGuardado(id!, {
        repositorio: obtenerRepositorio(),
        precios: obtenerPrecios(),
        config: await cargarConfigRemota(),
      }),
    [id],
  );
  const { datos, cargando, falloCargar, recargar } = useCarga(id === null ? null : cargar);
  const { ocupado, fallo, ejecutar } = useAccion();

  /** Guarda el precio de venta (entero, con IVA) y recalcula los márgenes. */
  const guardarPrecio = useCallback(
    async (clave: string, precio: number) => {
      const guardado = await ejecutar(() => obtenerPrecios().guardarPrecio(clave, precio));
      if (guardado) recargar();
      return guardado;
    },
    [ejecutar, recargar],
  );

  return {
    resultado: datos ?? null,
    cargando,
    noEncontrado: datos === null,
    falloCargar,
    recargar,
    guardarPrecio,
    guardando: ocupado,
    falloGuardar: fallo,
  };
}

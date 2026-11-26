"use client";

import { useCallback, useState } from "react";
import { detectarRepetida, mensajeProveedor, type MotivoDiferencia } from "@facturin/core";
import { obtenerRepositorio } from "../../../lib/controlador";
import { conteoDesde, guardarRecepcion, lineasRecepcion, marcarLinea, recepcionDe, totalFaltante, type Conteo } from "../logica/recepcion";
import { useAccion } from "./useAccion";
import { useCarga } from "./useCarga";
import { useIdioma } from "./useIdioma";

/** Conteo de lo que llegó, mensaje al proveedor y guardado de la recepción. */
export function useRecepcion(id: string | null) {
  const cargar = useCallback(async () => {
    const repositorio = obtenerRepositorio();
    const registro = await repositorio.obtener(id!);
    if (!registro) return null;
    const repetida = detectarRepetida(registro.documento, await repositorio.listar(), { excluirId: registro.id });
    return { registro, repetida };
  }, [id]);
  const { datos, cargando, falloCargar, recargar } = useCarga(id === null ? null : cargar);
  const { ocupado, fallo, ejecutar } = useAccion();
  const { idioma } = useIdioma();

  const registro = datos?.registro ?? null;
  const items = registro?.documento.items ?? [];

  // El conteo en edición pertenece a los datos cargados; si cambian, se parte de lo guardado.
  const [edicion, setEdicion] = useState<{ de: unknown; conteo: Conteo }>({ de: null, conteo: {} });
  const conteo = edicion.de === datos ? edicion.conteo : conteoDesde(items, registro?.recepcion);

  /** `recibido`: unidades que llegaron bien (en líneas sin cantidad, 1 llegó y 0 no llegó). */
  const marcar = (indice: number, recibido: number, motivo: MotivoDiferencia) =>
    setEdicion({ de: datos, conteo: marcarLinea(conteo, items, indice, recibido, motivo) });

  const guardarConteo = async (aGuardar: Conteo) => {
    if (!registro) return false;
    const guardado = await ejecutar(() => guardarRecepcion(registro.id, recepcionDe(items, aGuardar, new Date()), obtenerRepositorio()));
    // Al releer, el conteo y `registro` salen de lo guardado.
    if (guardado) recargar();
    return guardado;
  };

  const recepcion = recepcionDe(items, conteo, new Date());

  return {
    registro,
    repetida: datos?.repetida ?? null,
    /** Boletas y "otro" no pasan por recepción. */
    aplica: registro?.documento.tipoDocumento === "factura",
    lineas: lineasRecepcion(items, conteo),
    diferencias: recepcion.diferencias,
    totalAproximado: totalFaltante(items, conteo),
    /** `""` si no hay diferencias. Sigue el idioma de la pantalla. */
    mensaje: registro ? mensajeProveedor(registro.documento, recepcion, idioma) : "",
    marcar,
    llegoTodo: () => guardarConteo({}),
    guardar: () => guardarConteo(conteo),
    cargando,
    noEncontrado: datos === null,
    falloCargar,
    recargar,
    guardando: ocupado,
    falloGuardar: fallo,
  };
}

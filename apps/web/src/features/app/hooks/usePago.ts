"use client";

import { useCallback, useState } from "react";
import { sugerirPago } from "@facturin/core";
import { obtenerPlazos, obtenerRepositorio } from "../../../lib/controlador";
import { confirmarPago, esOpcionFija, opcionSugerida, resolverSeleccion, type OpcionPago } from "../logica/pago";
import { useAccion } from "./useAccion";
import { useCarga } from "./useCarga";

interface Formulario {
  opcion: OpcionPago | null;
  fecha: string;
  yaPagada: boolean;
}

/** Plazo sugerido, vencimiento y confirmación del pago de una factura. */
export function usePago(id: string | null) {
  const cargar = useCallback(async () => {
    const registro = await obtenerRepositorio().obtener(id!);
    if (!registro) return null;
    const rut = registro.documento.rutEmisor;
    const recordado = rut ? await obtenerPlazos().obtenerPlazo(rut) : null;
    return { registro, sugerencia: sugerirPago(registro.documento, recordado) };
  }, [id]);
  const { datos, cargando, falloCargar, recargar } = useCarga(id === null ? null : cargar);
  const { ocupado, fallo, ejecutar } = useAccion();

  const registro = datos?.registro ?? null;
  const pago = registro?.pago;
  const inicial: Formulario = pago
    ? { opcion: esOpcionFija(pago.plazoDias) ? pago.plazoDias : "otro", fecha: pago.vencimiento, yaPagada: pago.pagadoEn !== null }
    : {
        opcion: datos ? opcionSugerida(datos.sugerencia) : null,
        fecha: datos?.sugerencia.vencimiento ?? "",
        yaPagada: true,
      };

  const [edicion, setEdicion] = useState<{ de: unknown; formulario: Formulario } | null>(null);
  const formulario = edicion && edicion.de === datos ? edicion.formulario : inicial;
  const cambiar = (cambios: Partial<Formulario>) => setEdicion({ de: datos, formulario: { ...formulario, ...cambios } });

  const { opcion, fecha, yaPagada } = formulario;
  const resuelto = registro && opcion !== null ? resolverSeleccion(registro.documento, { opcion, fecha }) : null;

  return {
    registro,
    aplica: registro?.documento.tipoDocumento === "factura",
    /** `origen` dice de dónde salió la preselección. */
    sugerencia: datos?.sugerencia ?? null,
    opcion,
    fecha,
    yaPagada,
    /** Con `fecha`, la fija a la vez que la opción (dos setters seguidos se pisan). */
    elegir: (nueva: OpcionPago, fecha?: string) => cambiar(fecha === undefined ? { opcion: nueva } : { opcion: nueva, fecha }),
    cambiarFecha: (nueva: string) => cambiar({ fecha: nueva }),
    cambiarYaPagada: (nueva: boolean) => cambiar({ yaPagada: nueva }),
    /** Vencimiento resultante y si hay que pedir la fecha u ofrecer "Ya la pagué". */
    resuelto,
    puedeConfirmar: !!resuelto?.vencimiento,
    confirmar: async () => {
      if (!registro || opcion === null) return false;
      const guardado = await ejecutar(() =>
        confirmarPago(
          registro.id,
          { opcion, fecha, yaPagada },
          { repositorio: obtenerRepositorio(), plazos: obtenerPlazos(), ahora: new Date() },
        ),
      );
      if (guardado) recargar();
      return guardado;
    },
    cargando,
    noEncontrado: datos === null,
    falloCargar,
    recargar,
    guardando: ocupado,
    falloGuardar: fallo,
  };
}

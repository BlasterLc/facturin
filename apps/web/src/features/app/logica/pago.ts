import {
  calcularVencimiento,
  type DocumentoExtraido,
  type RepositorioDocumentos,
  type RepositorioPlazos,
  type SugerenciaPago,
} from "@facturin/core";

/** Contado, 30 días, 60 días u otra fecha. */
export type OpcionPago = 0 | 30 | 60 | "otro";

export interface SeleccionPago {
  opcion: OpcionPago;
  /** Vencimiento escrito por la persona (AAAA-MM-DD), cuando se pide. */
  fecha?: string | null;
  /** Solo con contado; marcado si no se indica. */
  yaPagada?: boolean;
}

export interface PagoResuelto {
  plazoDias: number | null;
  /** `null` mientras falte la fecha: no se puede confirmar. */
  vencimiento: string | null;
  pideFecha: boolean;
  ofreceYaPagada: boolean;
}

export const esOpcionFija = (dias: number | null): dias is 0 | 30 | 60 => dias === 0 || dias === 30 || dias === 60;

/** La opción que se preselecciona; `null` si no hay nada que sugerir. */
export function opcionSugerida(sugerencia: SugerenciaPago): OpcionPago | null {
  if (sugerencia.origen === "ninguno") return null;
  return esOpcionFija(sugerencia.plazoDias) ? sugerencia.plazoDias : "otro";
}

const fechaValida = (fecha: string | null | undefined): string | null =>
  fecha && calcularVencimiento(fecha, 0) !== null ? fecha : null;

export function resolverSeleccion(documento: DocumentoExtraido, { opcion, fecha }: SeleccionPago): PagoResuelto {
  const emision = fechaValida(documento.fecha);
  const escrita = fechaValida(fecha);
  const ofreceYaPagada = opcion === 0;
  if (opcion === "otro") {
    const dias = emision && escrita ? (Date.parse(escrita) - Date.parse(emision)) / 86_400_000 : null;
    return { plazoDias: dias !== null && dias >= 0 ? dias : null, vencimiento: escrita, pideFecha: true, ofreceYaPagada };
  }
  const calculado = emision ? calcularVencimiento(emision, opcion) : null;
  return { plazoDias: opcion, vencimiento: calculado ?? escrita, pideFecha: calculado === null, ofreceYaPagada };
}

export async function confirmarPago(
  id: string,
  seleccion: SeleccionPago,
  { repositorio, plazos, ahora }: { repositorio: RepositorioDocumentos; plazos: RepositorioPlazos; ahora: Date },
): Promise<void> {
  const registro = await repositorio.obtener(id);
  if (!registro) throw new Error("El documento ya no está en el historial.");
  const { plazoDias, vencimiento } = resolverSeleccion(registro.documento, seleccion);
  if (!vencimiento) throw new Error("Falta la fecha de vencimiento.");
  const anterior = registro.pago?.pagadoEn ?? null;
  const pagadoEn = seleccion.opcion !== 0 ? anterior : (seleccion.yaPagada ?? true) ? (anterior ?? ahora.toISOString()) : null;
  await repositorio.actualizar(id, { pago: { plazoDias, vencimiento, pagadoEn } });

  const rut = registro.documento.rutEmisor;
  if (rut && seleccion.opcion !== "otro") {
    // Recordar el plazo es una comodidad: si falla, el pago ya quedó guardado.
    await plazos.guardarPlazo(rut, seleccion.opcion).catch(() => {});
  }
}

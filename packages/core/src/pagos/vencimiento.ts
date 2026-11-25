import type { DocumentoExtraido } from "../tipos";

export interface SugerenciaPago {
  origen: "factura" | "condicion" | "proveedor" | "ninguno";
  plazoDias: number | null;
  vencimiento: string | null;
}

const dos = (n: number) => String(n).padStart(2, "0");

/** La fecha ISO de `ahora` según el reloj del equipo (no en UTC). */
export function fechaLocal(ahora: Date): string {
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}

/** Fecha ISO más `plazoDias` días; `null` si la fecha o el plazo no son válidos. */
export function calcularVencimiento(fecha: string, plazoDias: number): string | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!partes || !Number.isInteger(plazoDias) || plazoDias < 0) return null;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const base = new Date(Date.UTC(anio, mes - 1, dia));
  if (base.getUTCFullYear() !== anio || base.getUTCMonth() !== mes - 1 || base.getUTCDate() !== dia) return null;
  const fin = new Date(Date.UTC(anio, mes - 1, dia + plazoDias));
  return fin.toISOString().slice(0, 10);
}

const MAXIMO_PLAZO = 365;

const esFechaIso = (fecha: string) => calcularVencimiento(fecha, 0) !== null;

const diasEntre = (desde: string, hasta: string) => (Date.parse(hasta) - Date.parse(desde)) / 86_400_000;

/**
 * Lo que se preselecciona al elegir el pago, en orden: vencimiento impreso, condición leída,
 * plazo recordado del proveedor, nada. La persona siempre confirma.
 */
export function sugerirPago(documento: DocumentoExtraido, plazoRecordado: number | null): SugerenciaPago {
  const { fecha } = documento;
  const impreso = documento.fechaVencimiento ?? null;
  const leido = documento.plazoDias ?? null;
  if (impreso !== null && esFechaIso(impreso)) {
    // El plazo sale de las dos fechas, para que nunca contradiga el vencimiento impreso.
    const dias = fecha !== null && esFechaIso(fecha) ? diasEntre(fecha, impreso) : null;
    // Un vencimiento anterior a la emisión, o a más de un año, es una mala lectura.
    if (dias === null || (dias >= 0 && dias <= MAXIMO_PLAZO)) {
      return { origen: "factura", plazoDias: dias, vencimiento: impreso };
    }
  }
  const plazoDias = leido ?? plazoRecordado;
  if (plazoDias === null) return { origen: "ninguno", plazoDias: null, vencimiento: null };
  return {
    origen: leido !== null ? "condicion" : "proveedor",
    plazoDias,
    vencimiento: fecha === null ? null : calcularVencimiento(fecha, plazoDias),
  };
}

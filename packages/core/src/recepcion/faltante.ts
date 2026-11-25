import type { Diferencia, ItemDocumento, MotivoDiferencia } from "../tipos";

const FACTOR_IVA = 1.19;

function baseNeta(item: ItemDocumento): number | null {
  if (item.netoLinea !== null) return item.netoLinea;
  if (item.subtotal !== null) return item.subtotal - (item.descuento ?? 0) + (item.flete ?? 0);
  if (item.cantidad !== null && item.precioUnitario !== null) return item.cantidad * item.precioUnitario;
  return null;
}

/** Fracción de la línea que no llegó bien. Sin cantidad, la línea llegó entera o no llegó. */
function proporcionFaltante(cantidad: number | null, recibido: number): number | null {
  if (cantidad === null) return recibido > 0 ? 0 : 1;
  if (!(cantidad > 0)) return null;
  return Math.max(cantidad - recibido, 0) / cantidad;
}

/**
 * Monto aproximado, con IVA e impuesto específico, de lo que no llegó bien en una línea.
 * `null` si la línea no tiene base para calcularlo.
 */
export function montoFaltante(item: ItemDocumento, recibido: number): number | null {
  const proporcion = proporcionFaltante(item.cantidad, recibido);
  const base = baseNeta(item);
  if (proporcion === null || base === null || !(base > 0)) return null;
  return Math.round((base * FACTOR_IVA + (item.impuestoEspecifico ?? 0)) * proporcion);
}

/** `null` si no hay diferencia. Lanza `RangeError` si el ítem no existe o `recibido` está fuera de rango. */
export function crearDiferencia(
  items: ItemDocumento[],
  indice: number,
  recibido: number,
  motivo: MotivoDiferencia,
): Diferencia | null {
  const item = items[indice];
  if (!item) throw new RangeError(`No hay un ítem en la posición ${indice}.`);
  const facturado = item.cantidad;
  if (!Number.isFinite(recibido) || recibido < 0 || (facturado !== null && recibido > facturado)) {
    throw new RangeError(`La cantidad recibida (${recibido}) está fuera de rango.`);
  }
  const completa = facturado === null ? recibido > 0 : recibido === facturado;
  if (completa) return null;
  return { indice, descripcion: item.descripcion, facturado, recibido, motivo, montoAproximado: montoFaltante(item, recibido) };
}

import {
  crearDiferencia,
  montoFaltante,
  type Diferencia,
  type ItemDocumento,
  type MotivoDiferencia,
  type Recepcion,
  type RepositorioDocumentos,
} from "@facturin/core";

/** Solo las líneas que no llegaron completas, por posición del ítem. */
export type Conteo = Record<number, { recibido: number; motivo: MotivoDiferencia }>;

export interface LineaRecepcion {
  indice: number;
  descripcion: string;
  cantidad: number | null;
  /** Sin cantidad en la factura: solo "llegó" (`recibido` 1) o "no llegó" (0). */
  sinCantidad: boolean;
  /** `false` en líneas con cantidad cero o negativa: no se ofrece contarlas. */
  contable: boolean;
  completa: boolean;
  recibido: number;
  motivo: MotivoDiferencia | null;
  montoAproximado: number | null;
}

const esContable = (item: ItemDocumento) => item.cantidad === null || item.cantidad > 0;
const esperado = (item: ItemDocumento) => item.cantidad ?? 1;

export function lineasRecepcion(items: ItemDocumento[], conteo: Conteo): LineaRecepcion[] {
  return items.map((item, indice) => {
    const marca = conteo[indice];
    return {
      indice,
      descripcion: item.descripcion,
      cantidad: item.cantidad,
      sinCantidad: item.cantidad === null,
      contable: esContable(item),
      completa: !marca,
      recibido: marca ? marca.recibido : esperado(item),
      motivo: marca?.motivo ?? null,
      montoAproximado: marca ? montoFaltante(item, marca.recibido) : null,
    };
  });
}

/** Anota cuánto llegó bien de una línea, siempre dentro del rango facturado. No modifica el conteo recibido. */
export function marcarLinea(
  conteo: Conteo,
  items: ItemDocumento[],
  indice: number,
  recibido: number,
  motivo: MotivoDiferencia,
): Conteo {
  const item = items[indice];
  if (!item || !esContable(item) || !Number.isFinite(recibido)) return conteo;
  const valor = Math.min(Math.max(recibido, 0), esperado(item));
  const completa = item.cantidad === null ? valor > 0 : valor === item.cantidad;
  const resto = { ...conteo };
  delete resto[indice];
  return completa ? resto : { ...resto, [indice]: { recibido: valor, motivo } };
}

function diferencias(items: ItemDocumento[], conteo: Conteo): Diferencia[] {
  return Object.entries(conteo)
    .map(([indice, marca]) => crearDiferencia(items, Number(indice), marca.recibido, marca.motivo))
    .filter((d): d is Diferencia => d !== null);
}

export function recepcionDe(items: ItemDocumento[], conteo: Conteo, ahora: Date): Recepcion {
  return { revisadaEn: ahora.toISOString(), diferencias: diferencias(items, conteo) };
}

export function totalFaltante(items: ItemDocumento[], conteo: Conteo): number {
  return diferencias(items, conteo).reduce((total, d) => total + (d.montoAproximado ?? 0), 0);
}

/** El conteo de una recepción guardada, sin las líneas que se editaron después. */
export function conteoDesde(items: ItemDocumento[], recepcion: Recepcion | undefined): Conteo {
  const conteo: Conteo = {};
  for (const d of recepcion?.diferencias ?? []) {
    const item = items[d.indice];
    if (item && item.descripcion === d.descripcion && item.cantidad === d.facturado) {
      conteo[d.indice] = { recibido: d.recibido, motivo: d.motivo };
    }
  }
  return conteo;
}

export async function guardarRecepcion(id: string, recepcion: Recepcion, repositorio: RepositorioDocumentos): Promise<void> {
  await repositorio.actualizar(id, { recepcion });
}

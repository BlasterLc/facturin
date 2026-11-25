import { claveFolio } from "../costos/folio";
import type { RegistroDocumento } from "../tipos";
import { calcularVencimiento } from "./vencimiento";

export interface PagoListado {
  registro: RegistroDocumento;
  /** Otra factura guardada representa la misma deuda: esta no entra en las sumas. */
  repetida: boolean;
}

export interface ResumenPagos {
  vencidas: PagoListado[];
  proximas: PagoListado[];
  posteriores: PagoListado[];
  sinPlazo: PagoListado[];
  pagadas: PagoListado[];
  totalPorPagar: number;
  totalVencido: number;
  totalProximas: number;
}

const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Qué copia representa la deuda: una pagada antes que una con plazo, y esta antes que una sin plazo. */
function preferencia({ pago }: RegistroDocumento): number {
  if (!pago) return 0;
  return pago.pagadoEn === null ? 1 : 2;
}

/**
 * Las facturas con el mismo RUT y folio son copias: cuenta la de mayor preferencia y, entre
 * iguales, la primera guardada. Devuelve los id de las demás.
 */
function idsRepetidos(facturas: RegistroDocumento[]): Set<string> {
  const cuentan = new Map<string, RegistroDocumento>();
  const repetidos = new Set<string>();
  const porAntiguedad = [...facturas].sort((a, b) => comparar(a.creadoEn, b.creadoEn));
  for (const registro of porAntiguedad) {
    const folio = claveFolio(registro.documento.folio);
    if (!registro.documento.rutEmisor || folio === null) continue;
    const clave = `${registro.documento.rutEmisor}|${folio}`;
    const actual = cuentan.get(clave);
    if (!actual) {
      cuentan.set(clave, registro);
    } else if (preferencia(registro) > preferencia(actual)) {
      repetidos.add(actual.id);
      cuentan.set(clave, registro);
    } else {
      repetidos.add(registro.id);
    }
  }
  return repetidos;
}

function sumar(grupo: PagoListado[]): number {
  return grupo.reduce((total, p) => total + (p.repetida ? 0 : (p.registro.documento.total ?? 0)), 0);
}

/** `hoy` es la fecha local del equipo (`fechaLocal`). Solo entran las facturas. */
export function resumenPagos(registros: RegistroDocumento[], hoy: string): ResumenPagos {
  const facturas = registros.filter((r) => r.documento.tipoDocumento === "factura");
  const repetidos = idsRepetidos(facturas);
  const limite = calcularVencimiento(hoy, 7) ?? hoy;

  const vencidas: PagoListado[] = [];
  const proximas: PagoListado[] = [];
  const posteriores: PagoListado[] = [];
  const sinPlazo: PagoListado[] = [];
  const pagadas: PagoListado[] = [];

  for (const registro of facturas) {
    const listado = { registro, repetida: repetidos.has(registro.id) };
    const { pago } = registro;
    if (!pago) sinPlazo.push(listado);
    else if (pago.pagadoEn !== null) pagadas.push(listado);
    else if (pago.vencimiento < hoy) vencidas.push(listado);
    else if (pago.vencimiento <= limite) proximas.push(listado);
    else posteriores.push(listado);
  }

  for (const grupo of [vencidas, proximas, posteriores]) {
    grupo.sort(
      (a, b) =>
        comparar(a.registro.pago!.vencimiento, b.registro.pago!.vencimiento) ||
        comparar(a.registro.creadoEn, b.registro.creadoEn),
    );
  }
  sinPlazo.sort((a, b) => comparar(b.registro.creadoEn, a.registro.creadoEn));
  pagadas.sort((a, b) => comparar(b.registro.pago!.pagadoEn!, a.registro.pago!.pagadoEn!));

  const totalVencido = sumar(vencidas);
  const totalProximas = sumar(proximas);
  return {
    vencidas, proximas, posteriores, sinPlazo, pagadas,
    totalPorPagar: totalVencido + totalProximas + sumar(posteriores),
    totalVencido,
    totalProximas,
  };
}

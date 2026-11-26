import { resumenPagos, type RegistroDocumento } from "@facturin/core";
import { estadoRecepcion } from "../lib/recepcion";
import { claveFactura } from "./pagos";

export interface Avisos {
  /** Facturas sin revisar la mercadería (sin contar copias). */
  porRecibir: number;
  /** Facturas vencidas o que vencen en los próximos 7 días. */
  pagosUrgentes: number;
  vencidas: number;
  totalUrgente: number;
}

/** `hoy` es la fecha local del equipo (`fechaLocal(new Date())`). */
export function avisosDe(registros: RegistroDocumento[], hoy: string): Avisos {
  const resumen = resumenPagos(registros, hoy);
  const grupos = [resumen.vencidas, resumen.proximas, resumen.posteriores, resumen.sinPlazo, resumen.pagadas];
  const copias = new Set(grupos.flat().filter((p) => p.repetida).map((p) => p.registro.id));
  // Una factura contada en otra copia suya no está por recibir (misma regla que en Pagos).
  const contadas = new Set(registros.filter((r) => r.recepcion && r.documento.tipoDocumento === "factura").map(claveFactura));
  const porRecibir = registros.filter(
    (r) => estadoRecepcion(r) === "por-recibir" && !copias.has(r.id) && !contadas.has(claveFactura(r)),
  ).length;
  const urgentes = [...resumen.vencidas, ...resumen.proximas].filter((p) => !p.repetida);
  return {
    porRecibir,
    pagosUrgentes: urgentes.length,
    vencidas: resumen.vencidas.filter((p) => !p.repetida).length,
    totalUrgente: resumen.totalVencido + resumen.totalProximas,
  };
}

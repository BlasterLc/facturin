import { resumenPagos } from "./pagos/resumen";
import { calcularVencimiento, fechaLocal } from "./pagos/vencimiento";
import type { RegistroDocumento, TipoDocumento, Validacion } from "./tipos";

/**
 * Una celda con el tipo con que debe guardarse; `null` es una celda vacía. Un `texto` se escribe
 * siempre como texto, aunque parezca una fórmula o un número. Una `fecha` es ISO (`aaaa-mm-dd`).
 */
export type CeldaPlanilla =
  | { tipo: "texto" | "fecha"; valor: string }
  | { tipo: "monto" | "numero"; valor: number }
  | null;

export interface ColumnaPlanilla {
  titulo: string;
  /** Ancho aproximado en caracteres. */
  ancho: number;
}

export interface HojaPlanilla {
  nombre: string;
  columnas: ColumnaPlanilla[];
  filas: CeldaPlanilla[][];
}

const MAXIMO_TEXTO = 32_767;
/** Antes de esta fecha las planillas no cuentan los días correctamente. */
const PRIMERA_FECHA = "1900-03-01";

const NOMBRE_TIPO: Record<TipoDocumento, string> = { factura: "Factura", boleta: "Boleta", otro: "Otro" };

function texto(valor: string | null | undefined): CeldaPlanilla {
  if (!valor) return null;
  let recortado = valor.slice(0, MAXIMO_TEXTO);
  // No dejar sola la primera mitad de un carácter que ocupa dos posiciones.
  if (recortado.length < valor.length) recortado = recortado.replace(/[\uD800-\uDBFF]$/, "");
  return { tipo: "texto", valor: recortado };
}

function cifra(tipo: "monto" | "numero", valor: number | null | undefined): CeldaPlanilla {
  return typeof valor === "number" && Number.isFinite(valor) ? { tipo, valor } : null;
}

const monto = (valor: number | null | undefined) => cifra("monto", valor);

/** Una fecha que la planilla no puede representar se deja como texto, tal como está. */
function fecha(valor: string | null | undefined): CeldaPlanilla {
  if (valor && valor >= PRIMERA_FECHA && calcularVencimiento(valor, 0) === valor) return { tipo: "fecha", valor };
  return texto(valor);
}

/** El día local de un instante ISO; una fecha sin hora se conserva. */
function dia(instante: string): string {
  if (!instante.includes("T")) return instante;
  const momento = new Date(instante);
  return Number.isNaN(momento.getTime()) ? instante : fechaLocal(momento);
}

function revision({ errores, advertencias }: Validacion): string {
  if (errores.length > 0) return "No cuadra";
  return advertencias.length > 0 ? "Revisar" : "Cuadra";
}

function estadoRecepcion({ recepcion }: RegistroDocumento): string {
  if (!recepcion) return "Por recibir";
  return recepcion.diferencias.length > 0 ? "Con faltantes" : "Recibida";
}

function estadoPago({ pago }: RegistroDocumento): string {
  if (!pago) return "Sin plazo";
  return pago.pagadoEn === null ? "Por pagar" : "Pagada";
}

/** Los id de las copias que la pantalla de Pagos no suma. La fecha de hoy no influye en cuáles son. */
function idsRepetidos(registros: RegistroDocumento[]): Set<string> {
  const { vencidas, proximas, posteriores, sinPlazo, pagadas } = resumenPagos(registros, PRIMERA_FECHA);
  const todas = [...vencidas, ...proximas, ...posteriores, ...sinPlazo, ...pagadas];
  return new Set(todas.filter((p) => p.repetida).map((p) => p.registro.id));
}

function hoja(nombre: string, columnas: [string, number][], filas: CeldaPlanilla[][]): HojaPlanilla {
  return { nombre, columnas: columnas.map(([titulo, ancho]) => ({ titulo, ancho })), filas };
}

function hojaDocumentos(registros: RegistroDocumento[]): HojaPlanilla {
  const repetidos = idsRepetidos(registros);
  const filas = registros.map((r): CeldaPlanilla[] => {
    const d = r.documento;
    const esFactura = d.tipoDocumento === "factura";
    const pago = esFactura ? r.pago : undefined;
    const otros = d.impuestosAdicionales.length > 0
      ? d.impuestosAdicionales.reduce((suma, i) => suma + i.monto, 0)
      : null;
    return [
      fecha(d.fecha), texto(d.emisor), texto(d.rutEmisor), texto(NOMBRE_TIPO[d.tipoDocumento]), texto(d.folio),
      monto(d.neto), monto(d.iva), monto(d.exento), monto(d.depositoEnvases), monto(otros), monto(d.total),
      texto(revision(r.validacion)),
      esFactura ? texto(estadoRecepcion(r)) : null,
      esFactura ? texto(estadoPago(r)) : null,
      fecha(pago?.vencimiento),
      pago && pago.pagadoEn !== null ? fecha(dia(pago.pagadoEn)) : null,
      repetidos.has(r.id) ? texto("Posible repetida") : null,
    ];
  });
  return hoja(
    "Documentos",
    [
      ["Fecha", 12], ["Proveedor", 34], ["RUT", 13], ["Tipo", 9], ["Folio", 13], ["Neto", 12], ["IVA", 11],
      ["Exento", 11], ["Envases", 11], ["Otros impuestos", 16], ["Total", 13], ["Revisión", 11],
      ["Recepción", 14], ["Pago", 11], ["Vence", 12], ["Pagada el", 12], ["Aviso", 17],
    ],
    filas,
  );
}

function hojaProductos(registros: RegistroDocumento[]): HojaPlanilla {
  const filas = registros.flatMap(({ documento: d }) =>
    d.items.map((i): CeldaPlanilla[] => [
      fecha(d.fecha), texto(d.emisor), texto(d.folio), texto(i.codigo), texto(i.descripcion),
      cifra("numero", i.cantidad), monto(i.precioUnitario), monto(i.subtotal), monto(i.descuento), monto(i.flete),
      monto(i.netoLinea), monto(i.impuestoEspecifico),
    ]),
  );
  return hoja(
    "Productos",
    [
      ["Fecha", 12], ["Proveedor", 34], ["Folio", 13], ["Código", 15], ["Producto", 44], ["Cantidad", 10],
      ["Precio unitario", 15], ["Subtotal", 12], ["Descuento", 12], ["Flete", 10], ["Neto línea", 13],
      ["Impuesto específico", 20],
    ],
    filas,
  );
}

/** Las hojas de la planilla que se exporta, en orden; conserva el orden de `registros`. */
export function armarPlanilla(registros: RegistroDocumento[]): HojaPlanilla[] {
  return [hojaDocumentos(registros), hojaProductos(registros)];
}

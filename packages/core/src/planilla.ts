import type { Idioma } from "./mensajes";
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

type Columnas = [string, number][];

interface Textos {
  hojas: { documentos: string; productos: string };
  columnasDocumentos: Columnas;
  columnasProductos: Columnas;
  tipo: Record<TipoDocumento, string>;
  revision: { noCuadra: string; revisar: string; cuadra: string };
  recepcion: { porRecibir: string; conFaltantes: string; recibida: string };
  pago: { sinPlazo: string; porPagar: string; pagada: string };
  repetida: string;
}

const TEXTOS: Record<Idioma, Textos> = {
  es: {
    hojas: { documentos: "Documentos", productos: "Productos" },
    columnasDocumentos: [
      ["Fecha", 12], ["Proveedor", 34], ["RUT", 13], ["Tipo", 9], ["Folio", 13], ["Neto", 12], ["IVA", 11],
      ["Exento", 11], ["Envases", 11], ["Otros impuestos", 16], ["Total", 13], ["Revisión", 11],
      ["Recepción", 14], ["Pago", 11], ["Vence", 12], ["Pagada el", 12], ["Aviso", 17],
    ],
    columnasProductos: [
      ["Fecha", 12], ["Proveedor", 34], ["Folio", 13], ["Código", 15], ["Producto", 44], ["Cantidad", 10],
      ["Precio unitario", 15], ["Subtotal", 12], ["Descuento", 12], ["Flete", 10], ["Neto línea", 13],
      ["Impuesto específico", 20],
    ],
    tipo: { factura: "Factura", boleta: "Boleta", otro: "Otro" },
    revision: { noCuadra: "No cuadra", revisar: "Revisar", cuadra: "Cuadra" },
    recepcion: { porRecibir: "Por recibir", conFaltantes: "Con faltantes", recibida: "Recibida" },
    pago: { sinPlazo: "Sin plazo", porPagar: "Por pagar", pagada: "Pagada" },
    repetida: "Posible repetida",
  },
  en: {
    hojas: { documentos: "Documents", productos: "Products" },
    columnasDocumentos: [
      ["Date", 12], ["Supplier", 34], ["Tax ID (RUT)", 13], ["Type", 9], ["Number", 13], ["Net", 12], ["VAT", 11],
      ["Exempt", 11], ["Deposits", 11], ["Other taxes", 16], ["Total", 13], ["Check", 15],
      ["Delivery", 15], ["Payment", 12], ["Due", 12], ["Paid on", 12], ["Notice", 19],
    ],
    columnasProductos: [
      ["Date", 12], ["Supplier", 34], ["Number", 13], ["Code", 15], ["Product", 44], ["Quantity", 10],
      ["Unit price", 15], ["Subtotal", 12], ["Discount", 12], ["Freight", 10], ["Line net", 13],
      ["Specific tax", 20],
    ],
    tipo: { factura: "Invoice", boleta: "Receipt", otro: "Other" },
    revision: { noCuadra: "Does not add up", revisar: "Review", cuadra: "Adds up" },
    recepcion: { porRecibir: "Pending", conFaltantes: "With shortages", recibida: "Received" },
    pago: { sinPlazo: "No due date", porPagar: "To pay", pagada: "Paid" },
    repetida: "Possible duplicate",
  },
};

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

function revision({ errores, advertencias }: Validacion, t: Textos): string {
  if (errores.length > 0) return t.revision.noCuadra;
  return advertencias.length > 0 ? t.revision.revisar : t.revision.cuadra;
}

function estadoRecepcion({ recepcion }: RegistroDocumento, t: Textos): string {
  if (!recepcion) return t.recepcion.porRecibir;
  return recepcion.diferencias.length > 0 ? t.recepcion.conFaltantes : t.recepcion.recibida;
}

function estadoPago({ pago }: RegistroDocumento, t: Textos): string {
  if (!pago) return t.pago.sinPlazo;
  return pago.pagadoEn === null ? t.pago.porPagar : t.pago.pagada;
}

/** Los id de las copias que la pantalla de Pagos no suma. La fecha de hoy no influye en cuáles son. */
function idsRepetidos(registros: RegistroDocumento[]): Set<string> {
  const { vencidas, proximas, posteriores, sinPlazo, pagadas } = resumenPagos(registros, PRIMERA_FECHA);
  const todas = [...vencidas, ...proximas, ...posteriores, ...sinPlazo, ...pagadas];
  return new Set(todas.filter((p) => p.repetida).map((p) => p.registro.id));
}

function hoja(nombre: string, columnas: Columnas, filas: CeldaPlanilla[][]): HojaPlanilla {
  return { nombre, columnas: columnas.map(([titulo, ancho]) => ({ titulo, ancho })), filas };
}

function hojaDocumentos(registros: RegistroDocumento[], t: Textos): HojaPlanilla {
  const repetidos = idsRepetidos(registros);
  const filas = registros.map((r): CeldaPlanilla[] => {
    const d = r.documento;
    const esFactura = d.tipoDocumento === "factura";
    const pago = esFactura ? r.pago : undefined;
    const otros = d.impuestosAdicionales.length > 0
      ? d.impuestosAdicionales.reduce((suma, i) => suma + i.monto, 0)
      : null;
    return [
      fecha(d.fecha), texto(d.emisor), texto(d.rutEmisor), texto(t.tipo[d.tipoDocumento]), texto(d.folio),
      monto(d.neto), monto(d.iva), monto(d.exento), monto(d.depositoEnvases), monto(otros), monto(d.total),
      texto(revision(r.validacion, t)),
      esFactura ? texto(estadoRecepcion(r, t)) : null,
      esFactura ? texto(estadoPago(r, t)) : null,
      fecha(pago?.vencimiento),
      pago && pago.pagadoEn !== null ? fecha(dia(pago.pagadoEn)) : null,
      repetidos.has(r.id) ? texto(t.repetida) : null,
    ];
  });
  return hoja(t.hojas.documentos, t.columnasDocumentos, filas);
}

function hojaProductos(registros: RegistroDocumento[], t: Textos): HojaPlanilla {
  const filas = registros.flatMap(({ documento: d }) =>
    d.items.map((i): CeldaPlanilla[] => [
      fecha(d.fecha), texto(d.emisor), texto(d.folio), texto(i.codigo), texto(i.descripcion),
      cifra("numero", i.cantidad), monto(i.precioUnitario), monto(i.subtotal), monto(i.descuento), monto(i.flete),
      monto(i.netoLinea), monto(i.impuestoEspecifico),
    ]),
  );
  return hoja(t.hojas.productos, t.columnasProductos, filas);
}

/** Las hojas de la planilla que se exporta, en orden; conserva el orden de `registros`. */
export function armarPlanilla(registros: RegistroDocumento[], idioma: Idioma = "es"): HojaPlanilla[] {
  const t = TEXTOS[idioma];
  return [hojaDocumentos(registros, t), hojaProductos(registros, t)];
}

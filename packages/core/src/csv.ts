import type { Idioma } from "./mensajes";
import type { RegistroDocumento, TipoDocumento } from "./tipos";

const ENCABEZADOS = [
  "fecha", "folio", "emisor", "rutEmisor", "tipoDocumento", "procedencia",
  "codigo", "descripcion", "cantidad", "precioUnitario", "subtotal", "descuento",
  "flete", "netoLinea", "impuestoEspecifico", "neto", "iva", "total",
];

const ENCABEZADOS_EN = [
  "date", "number", "supplier", "supplierTaxId", "documentType", "source",
  "code", "description", "quantity", "unitPrice", "subtotal", "discount",
  "freight", "lineNet", "specificTax", "net", "vat", "total",
];

const TIPO_EN: Record<TipoDocumento, string> = { factura: "invoice", boleta: "receipt", otro: "other" };
const ORIGEN_EN: Record<string, string> = { dispositivo: "device", nube: "cloud", manual: "manual" };

export interface OpcionesCsv {
  /** Idioma de los encabezados y de los valores que escribe la app. Por defecto, español. */
  idioma?: Idioma;
  separador?: ";" | ",";
  conBom?: boolean;
}

type Celda = string | number | null;

// Un texto que empieza (tras espacios, tab o CR) con =, +, - o @, o que empieza con tab o CR,
// una planilla lo puede interpretar como fórmula.
const PARECE_FORMULA = /^\s*[=+\-@\t\r]/;

function celda(valor: Celda, separador: string = ";"): string {
  if (valor === null) return "";
  let texto = String(valor);
  // Se protege todo texto, sin depender de la columna; los números nunca llevan apóstrofo.
  if (typeof valor === "string" && PARECE_FORMULA.test(texto)) texto = `'${texto}`;
  if (texto.includes(separador) || /["\r\n]/.test(texto)) texto = `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

export function exportarCsv(registros: RegistroDocumento[], opciones: OpcionesCsv = {}): string {
  const separador = opciones.separador ?? ";";
  const conBom = opciones.conBom ?? true;
  const fila = (celdas: Celda[]) => celdas.map((valor) => celda(valor, separador)).join(separador) + "\r\n";

  const enIngles = opciones.idioma === "en";
  let salida = (enIngles ? ENCABEZADOS_EN : ENCABEZADOS).join(separador) + "\r\n";
  for (const { documento: d, procedencia } of registros) {
    const tipo = enIngles ? TIPO_EN[d.tipoDocumento] : d.tipoDocumento;
    const origen = enIngles ? ORIGEN_EN[procedencia] : procedencia;
    const cabecera: Celda[] = [d.fecha, d.folio, d.emisor, d.rutEmisor, tipo, origen];
    const cola: Celda[] = [d.neto, d.iva, d.total];
    const vacio: Celda[] = Array.from({ length: 9 }, () => null);
    const items = d.items.length > 0
      ? d.items.map((i): Celda[] => [
          i.codigo, i.descripcion, i.cantidad, i.precioUnitario, i.subtotal, i.descuento, i.flete, i.netoLinea,
          i.impuestoEspecifico,
        ])
      : [vacio];
    for (const item of items) salida += fila([...cabecera, ...item, ...cola]);
  }
  return (conBom ? "\uFEFF" : "") + salida;
}

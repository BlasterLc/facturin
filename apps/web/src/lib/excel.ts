import { armarPlanilla, fechaLocal, type CeldaPlanilla, type HojaPlanilla, type Idioma, type RegistroDocumento } from "@facturin/core";
import type { Cell } from "write-excel-file/browser";

const FORMATO_MONTO = '"$"#,##0';
// En inglés va año primero, para que nadie confunda el día con el mes.
const FORMATO_FECHA: Record<Idioma, string> = { es: "dd-mm-yyyy", en: "yyyy-mm-dd" };
const FONDO_ENCABEZADO = "#E3EAE4";

function celda(origen: CeldaPlanilla, idioma: Idioma): Cell {
  if (origen === null) return null;
  switch (origen.tipo) {
    // Tipo y formato explícitos: un texto nunca se guarda como fórmula ni como número.
    case "texto":
      return { value: origen.valor, type: String, format: "@" };
    case "monto":
      return { value: origen.valor, type: Number, format: FORMATO_MONTO };
    case "numero":
      return { value: origen.valor, type: Number };
    case "fecha":
      // `aaaa-mm-dd` se interpreta en UTC, así la planilla recibe un día entero, sin hora.
      return { value: new Date(origen.valor), type: Date, format: FORMATO_FECHA[idioma] };
  }
}

function hoja({ nombre, columnas, filas }: HojaPlanilla, idioma: Idioma) {
  const encabezado: Cell[] = columnas.map(({ titulo }) => ({
    value: titulo,
    type: String,
    fontWeight: "bold",
    backgroundColor: FONDO_ENCABEZADO,
  }));
  return {
    sheet: nombre,
    data: [encabezado, ...filas.map((fila) => fila.map((c) => celda(c, idioma)))],
    columns: columnas.map(({ ancho }) => ({ width: ancho })),
    stickyRowsCount: 1,
  };
}

/**
 * Descarga los registros como planilla `.xlsx`. La librería se carga recién al exportar;
 * rechaza si no se puede cargar o generar el archivo.
 */
export async function descargarExcel(registros: RegistroDocumento[], nombre = "facturin", idioma: Idioma = "es"): Promise<void> {
  const { default: escribirExcel } = await import("write-excel-file/browser");
  await escribirExcel(armarPlanilla(registros, idioma).map((h) => hoja(h, idioma))).toFile(`${nombre}-${fechaLocal(new Date())}.xlsx`);
}

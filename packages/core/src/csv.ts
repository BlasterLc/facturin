import type { RegistroDocumento } from "./tipos";

const ENCABEZADOS = [
  "fecha", "folio", "emisor", "rutEmisor", "tipoDocumento", "procedencia",
  "codigo", "descripcion", "cantidad", "precioUnitario", "subtotal", "descuento",
  "flete", "netoLinea", "impuestoEspecifico", "neto", "iva", "total",
];

export interface OpcionesCsv {
  separador?: ";" | ",";
  conBom?: boolean;
}

function celda(valor: string | number | null, esTexto: boolean, separador: string = ";"): string {
  if (valor === null) return "";
  let texto = String(valor);
  if (esTexto && /^[=+\-@]/.test(texto)) texto = `'${texto}`;
  if (texto.includes(separador) || /["\r\n]/.test(texto)) texto = `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

export function exportarCsv(registros: RegistroDocumento[], opciones: OpcionesCsv = {}): string {
  const separador = opciones.separador ?? ";";
  const conBom = opciones.conBom ?? true;
  const fila = (celdas: [string | number | null, boolean][]) =>
    celdas.map(([valor, esTexto]) => celda(valor, esTexto, separador)).join(separador) + "\r\n";

  let salida = ENCABEZADOS.join(separador) + "\r\n";
  for (const { documento: d, procedencia } of registros) {
    const cabecera: [string | number | null, boolean][] = [
      [d.fecha, false], [d.folio, true], [d.emisor, true], [d.rutEmisor, false],
      [d.tipoDocumento, false], [procedencia, false],
    ];
    const cola: [string | number | null, boolean][] = [[d.neto, false], [d.iva, false], [d.total, false]];
    const vacio: [string | number | null, boolean][] = Array.from({ length: 9 }, () => [null, false]);
    const items = d.items.length > 0
      ? d.items.map((i): [string | number | null, boolean][] => [
          [i.codigo, true], [i.descripcion, true], [i.cantidad, false], [i.precioUnitario, false],
          [i.subtotal, false], [i.descuento, false], [i.flete, false], [i.netoLinea, false],
          [i.impuestoEspecifico, false],
        ])
      : [vacio];
    for (const item of items) salida += fila([...cabecera, ...item, ...cola]);
  }
  return (conBom ? "﻿" : "") + salida;
}

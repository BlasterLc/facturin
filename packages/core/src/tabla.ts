import { aEntero } from "./normalizar";

export type TablaCruda = { encabezados: string[]; filas: string[][] };

function sinTildes(s: unknown): string {
  return String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9% ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function claveDeEncabezado(encabezado: string): string | null {
  const t = sinTildes(encabezado);
  if (/TASA/.test(t)) return null;
  if (/BRUTO/.test(t)) return null;
  if (/MONTO.*DESC/.test(t)) return "descuento";
  if (/FLETE/.test(t)) return "flete";
  if (/IMPTO|IMPUESTO|ESPECIF/.test(t)) return "impuestoEspecifico";
  if (/SUB ?TOTAL/.test(t)) return "subtotal";
  if (/NETO/.test(t)) return "netoLinea";
  if (/^TOTAL/.test(t)) return null;
  if (/UNIT/.test(t)) return "precioUnitario";
  if (/CAJ|BOT|CANT/.test(t)) return "cantidad";
  if (/DESCRIP/.test(t)) return "descripcion";
  if (/^COD/.test(t)) return "codigo";
  return null;
}

export function tablaAItems(tabla: TablaCruda): { items: Record<string, unknown>[]; avisos: string[] } {
  const avisos: string[] = [];
  const encabezados: unknown[] = tabla && Array.isArray(tabla.encabezados) ? tabla.encabezados : [];
  const filas: unknown[] = tabla && Array.isArray(tabla.filas) ? tabla.filas : [];
  const claves = encabezados.map((e) => claveDeEncabezado(e as string));
  if (claves.every((c) => c === null)) avisos.push("No se reconoció ningún encabezado de columna.");
  const items = filas.map((fila, n) => {
    const celdas: unknown[] = Array.isArray(fila) ? fila : [];
    if (celdas.length !== encabezados.length) {
      avisos.push(`La fila ${n + 1} tiene ${celdas.length} celdas y hay ${encabezados.length} encabezados.`);
    }
    const item: Record<string, unknown> = {};
    claves.forEach((clave, i) => {
      if (!clave || celdas[i] === undefined) return;
      const valor = celdas[i];
      if (clave === "cantidad") {
        item.cantidad = aEntero(String(valor).split("/")[0]);
      } else if (clave === "descripcion" || clave === "codigo") {
        item[clave] = valor;
      } else {
        item[clave] = aEntero(valor);
      }
    });
    return item;
  });
  return { items, avisos };
}

import type { Hallazgo, Sugerencia, Validacion } from "@facturin/core";

export type EstadoLectura = "cuadra" | "revisar" | "no-cuadra";

function miles(n: number): string {
  return String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function numero(v: number | null | undefined): string {
  if (v === null || v === undefined) return "";
  if (!Number.isInteger(v)) return String(v).replace(".", ",");
  return v < 0 ? `-${miles(-v)}` : miles(v);
}

export function pesos(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  if (!Number.isInteger(v)) return `$${numero(v)}`;
  return v < 0 ? `-$${miles(-v)}` : `$${miles(v)}`;
}

export function fecha(iso: string | null | undefined): string {
  if (!iso) return "Sin fecha";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : iso;
}

export function rut(valor: string | null | undefined): string {
  if (!valor) return "—";
  const m = /^(\d+)-([\dkK])$/.exec(valor);
  return m ? `${miles(Number(m[1]))}-${m[2].toUpperCase()}` : valor;
}

export function estadoValidacion(v: Validacion): EstadoLectura {
  if (v.errores.length > 0) return "no-cuadra";
  if (v.advertencias.length > 0) return "revisar";
  return "cuadra";
}

const NOMBRE_CAMPO: Record<string, string> = {
  rutEmisor: "el RUT del proveedor",
  folio: "el número de folio",
  neto: "el neto",
  iva: "el IVA",
  total: "el total",
  tipoDocumento: "el tipo de documento",
};

function numeroDeLinea(campo: string | undefined): number | null {
  const m = /^items\[(\d+)\]/.exec(campo ?? "");
  return m ? Number(m[1]) + 1 : null;
}

export function textoHallazgo(h: Hallazgo): string {
  const { esperado, obtenido } = h;
  const conCifras = esperado !== undefined && obtenido !== undefined;
  const linea = numeroDeLinea(h.campo);
  switch (h.codigo) {
    case "SUMA_ITEMS":
      if (!conCifras) break;
      return `Los ítems suman ${pesos(obtenido)} y ${h.campo === "total" ? "el total" : "el neto"} dice ${pesos(esperado)}.`;
    case "IVA_NO_CUADRA":
      if (!conCifras) break;
      return h.mensaje.includes("neto")
        ? `El IVA dice ${pesos(obtenido)} y el 19% del neto es ${pesos(esperado)}.`
        : `El IVA dice ${pesos(obtenido)} y según el total debería ser ${pesos(esperado)}.`;
    case "TOTAL_NO_CUADRA":
      if (!conCifras) break;
      return `El total dice ${pesos(obtenido)} y neto más IVA más otros impuestos da ${pesos(esperado)}.`;
    case "NETO_LINEA_NO_CUADRA":
      if (!conCifras || linea === null) break;
      return `Línea ${linea}: subtotal menos descuento más flete da ${pesos(esperado)} y el neto de la línea dice ${pesos(obtenido)}.`;
    case "LINEA_NO_CUADRA":
      if (!conCifras || linea === null) break;
      return `Línea ${linea}: cantidad por precio da ${pesos(esperado)} y el subtotal dice ${pesos(obtenido)}.`;
    case "IMPUESTO_ESPECIFICO_NO_CUADRA":
      if (!conCifras) break;
      return `Los impuestos específicos de las líneas suman ${pesos(obtenido)} y los impuestos adicionales dicen ${pesos(esperado)}.`;
    case "CAMPO_OBLIGATORIO": {
      const nombre = h.campo ? NOMBRE_CAMPO[h.campo] : undefined;
      if (nombre) return `Falta ${nombre}.`;
      break;
    }
    case "MONTO_NO_ENTERO":
      return linea === null
        ? "Este monto debe ser un número entero de pesos."
        : `Línea ${linea}: los montos deben ser números enteros de pesos.`;
  }
  return h.mensaje;
}

export function textoSugerencia(_s: Sugerencia): string {
  return "coincide con la suma de las líneas, con el IVA y con el total.";
}

export function hallazgosDelCampo(v: Validacion, campo: string): { errores: Hallazgo[]; advertencias: Hallazgo[] } {
  return {
    errores: v.errores.filter((h) => h.campo === campo),
    advertencias: v.advertencias.filter((h) => h.campo === campo),
  };
}

const CAMPOS_MONTO = new Set(["neto", "iva", "total", "exento", "depositoEnvases", "impuestosAdicionales"]);

function esMonto(campo: string | undefined): boolean {
  return !!campo && (CAMPOS_MONTO.has(campo) || campo.startsWith("impuestosAdicionales["));
}

function contar(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

export function resumenRevision(v: Validacion): string {
  const partes: string[] = [];
  if (v.errores.length > 0) {
    const montos = v.errores.every((h) => esMonto(h.campo));
    partes.push(`${contar(v.errores.length, montos ? "monto" : "dato", montos ? "montos" : "datos")} por revisar`);
  }
  if (v.advertencias.length > 0) {
    const lineas = v.advertencias.every((h) => numeroDeLinea(h.campo) !== null);
    partes.push(`${contar(v.advertencias.length, lineas ? "línea" : "dato", lineas ? "líneas" : "datos")} para mirar`);
  }
  return partes.length === 0 ? "La lectura cuadra" : `Hay ${partes.join(" y ")}`;
}

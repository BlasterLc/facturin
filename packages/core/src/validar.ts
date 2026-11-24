import { normalizarFecha, rutValido } from "./normalizar";
import type { DocumentoExtraido, Hallazgo, Sugerencia, Validacion } from "./tipos";

const DIA_MS = 24 * 3600 * 1000;
const CAMPOS_ITEM = ["cantidad", "precioUnitario", "subtotal", "descuento", "flete", "netoLinea", "impuestoEspecifico"] as const;

const cero = (v: number | null | undefined): number => v ?? 0;
const cerca = (a: number, b: number, tol: number): boolean => Math.abs(a - b) <= tol;
const esEntero = (v: number | null | undefined): v is number => Number.isInteger(v);

function sugerirNeto(doc: DocumentoExtraido, errores: Hallazgo[], esFactura: boolean): Sugerencia[] {
  const falloSuma = errores.some((e) => e.codigo === "SUMA_ITEMS");
  if (!esFactura || !falloSuma || !esEntero(doc.iva) || doc.items.length === 0) return [];
  if (!doc.items.every((it) => esEntero(it.netoLinea))) return [];
  const candidato = doc.items.reduce((acc, it) => acc + cero(it.netoLinea), 0);
  if (candidato === doc.neto) return [];
  if (!cerca(doc.iva, Math.round(candidato * 0.19), 1)) return [];
  if (esEntero(doc.total)) {
    const adicionales = doc.impuestosAdicionales.reduce((acc, i) => acc + cero(i.monto), 0);
    if (!cerca(doc.total, candidato + cero(doc.exento) + cero(doc.depositoEnvases) + doc.iva + adicionales, 1)) return [];
  }
  return [{
    campo: "neto",
    actual: doc.neto,
    sugerido: candidato,
    mensaje: `El neto probablemente es ${candidato} (no ${doc.neto}): coincide con la suma de las líneas, con el IVA y con el total.`,
  }];
}

export function validarDocumento(doc: DocumentoExtraido, opciones?: { hoy?: Date }): Validacion {
  const hoy = opciones?.hoy ?? new Date();
  const errores: Hallazgo[] = [];
  const advertencias: Hallazgo[] = [];
  const err = (codigo: string, mensaje: string, extra: Partial<Hallazgo> = {}) => errores.push({ codigo, mensaje, ...extra });
  const adv = (codigo: string, mensaje: string, extra: Partial<Hallazgo> = {}) => advertencias.push({ codigo, mensaje, ...extra });

  const tieneDatosTributarios = esEntero(doc.neto) && doc.neto > 0 && esEntero(doc.iva);
  const esFactura = doc.tipoDocumento === "factura" || tieneDatosTributarios;
  const adicionales = doc.impuestosAdicionales.reduce((acc, i) => acc + cero(i.monto), 0);

  if (doc.tipoDocumento !== "factura" && tieneDatosTributarios) {
    adv("TIPO_INCOHERENTE", `El documento trae neto e IVA pero se leyó como '${doc.tipoDocumento}'. Se aplicaron las reglas de factura.`, { campo: "tipoDocumento", datos: { tipo: doc.tipoDocumento } });
  }
  if (doc.folio !== null && /^0+$/.test(doc.folio)) {
    adv("FOLIO_SOSPECHOSO", "El folio está formado solo por ceros.", { campo: "folio" });
  }

  if (!((doc.total ?? 0) > 0)) err("CAMPO_OBLIGATORIO", "Falta el total.", { campo: "total", datos: { campo: "total" } });
  if (!doc.tipoDocumento) err("CAMPO_OBLIGATORIO", "Falta el tipo de documento.", { campo: "tipoDocumento", datos: { campo: "tipoDocumento" } });
  if (esFactura) {
    for (const campo of ["rutEmisor", "folio", "neto", "iva"] as const) {
      if (doc[campo] === null || doc[campo] === undefined) err("CAMPO_OBLIGATORIO", `Falta ${campo} en la factura.`, { campo, datos: { campo } });
    }
  }

  // Debe ser una fecha ISO (AAAA-MM-DD) que exista: normalizarla no debe cambiarla.
  if (doc.fecha === null || normalizarFecha(doc.fecha) !== doc.fecha) {
    err("FECHA_INVALIDA", "La fecha no es válida.", { campo: "fecha" });
  } else {
    const f = new Date(`${doc.fecha}T00:00:00Z`);
    const limite = new Date(hoy.getTime() + DIA_MS);
    if (f > limite || f.getUTCFullYear() < 2000) err("FECHA_INVALIDA", "La fecha está fuera de rango.", { campo: "fecha" });
  }

  if (doc.rutEmisor !== null && !rutValido(doc.rutEmisor)) {
    err("RUT_INVALIDO", "El dígito verificador del RUT no coincide.", { campo: "rutEmisor" });
  }

  const montos: Array<[string, number | null | undefined]> = [
    ["neto", doc.neto], ["exento", doc.exento], ["depositoEnvases", doc.depositoEnvases], ["iva", doc.iva], ["total", doc.total],
  ];
  doc.items.forEach((it, i) => CAMPOS_ITEM.forEach((k) => montos.push([`items[${i}].${k}`, it[k]])));
  doc.impuestosAdicionales.forEach((imp, i) => montos.push([`impuestosAdicionales[${i}].monto`, imp.monto]));
  for (const [campo, valor] of montos) {
    if (valor !== null && valor !== undefined && !Number.isInteger(valor)) {
      err("MONTO_NO_ENTERO", `El monto ${campo} no es un entero (${valor}).`, { campo, obtenido: valor, datos: { campo, valor } });
    }
  }

  if (esFactura && doc.items.length === 0) err("SIN_ITEMS", "La factura no tiene líneas de detalle.", { campo: "items" });

  if (doc.items.length > 0) {
    const usaNetoLinea = doc.items.every((it) => esEntero(it.netoLinea));
    const suma = doc.items.reduce((acc, it) => acc + cero(usaNetoLinea ? it.netoLinea : it.subtotal), 0);
    const objetivo = esFactura ? doc.neto : doc.total;
    if (objetivo !== null) {
      const tol = Math.max(1, doc.items.length);
      if (!cerca(suma, objetivo, tol)) {
        err("SUMA_ITEMS", `La suma de los ítems (${suma}) no coincide con ${esFactura ? "el neto" : "el total"} (${objetivo}).`, { campo: esFactura ? "neto" : "total", esperado: objetivo, obtenido: suma, datos: { suma, objetivo } });
      }
    }
    doc.items.forEach((it, i) => {
      if (esEntero(it.cantidad) && esEntero(it.precioUnitario) && esEntero(it.subtotal)) {
        const esperado = it.cantidad * it.precioUnitario;
        // Según el formato, el valor de la línea viene antes o después del descuento de línea.
        if (!cerca(esperado, it.subtotal, 1) && !cerca(esperado - cero(it.descuento), it.subtotal, 1)) {
          adv("LINEA_NO_CUADRA", `Línea ${i + 1}: ${it.cantidad} × ${it.precioUnitario} no es ${it.subtotal}.`, { campo: `items[${i}].subtotal`, esperado, obtenido: it.subtotal, datos: { linea: i + 1, cantidad: it.cantidad, precio: it.precioUnitario, subtotal: it.subtotal } });
        }
      }
      if (esEntero(it.subtotal) && esEntero(it.netoLinea)) {
        const esperado = it.subtotal - cero(it.descuento) + cero(it.flete);
        // Si el subtotal ya viene con el descuento aplicado, el neto es subtotal + flete.
        const sinRestarDescuento = it.subtotal + cero(it.flete);
        if (!cerca(esperado, it.netoLinea, 1) && !cerca(sinRestarDescuento, it.netoLinea, 1)) {
          adv("NETO_LINEA_NO_CUADRA", `Línea ${i + 1}: subtotal − descuento + flete da ${esperado} y el neto de línea dice ${it.netoLinea}.`, { campo: `items[${i}].netoLinea`, esperado, obtenido: it.netoLinea, datos: { linea: i + 1, esperado, obtenido: it.netoLinea } });
        }
      }
    });

    // Solo se compara cuando todas las líneas traen el dato: con líneas faltantes la suma sería incompleta y daría falsas alarmas.
    if (esFactura && doc.items.every((it) => esEntero(it.impuestoEspecifico))) {
      const sumaLineas = doc.items.reduce((acc, it) => acc + cero(it.impuestoEspecifico), 0);
      if (!cerca(sumaLineas, adicionales, Math.max(1, doc.items.length))) {
        adv("IMPUESTO_ESPECIFICO_NO_CUADRA", `La suma de los impuestos específicos de las líneas (${sumaLineas}) no coincide con los impuestos adicionales del documento (${adicionales}).`, { campo: "impuestosAdicionales", esperado: adicionales, obtenido: sumaLineas, datos: { sumaLineas, adicionales } });
      }
    }
  }

  if (esFactura && esEntero(doc.neto) && esEntero(doc.iva)) {
    const ivaEsperado = Math.round(doc.neto * 0.19);
    if (!cerca(doc.iva, ivaEsperado, 1)) {
      err("IVA_NO_CUADRA", `El IVA (${doc.iva}) no es el 19% del neto (${ivaEsperado}).`, { campo: "iva", esperado: ivaEsperado, obtenido: doc.iva, datos: { esperado: ivaEsperado, obtenido: doc.iva } });
    }
    if (esEntero(doc.total)) {
      const totalEsperado = doc.neto + cero(doc.exento) + cero(doc.depositoEnvases) + doc.iva + adicionales;
      if (!cerca(doc.total, totalEsperado, 1)) {
        err("TOTAL_NO_CUADRA", `El total (${doc.total}) no coincide con neto + exento + envases + IVA + otros impuestos (${totalEsperado}).`, { campo: "total", esperado: totalEsperado, obtenido: doc.total, datos: { esperado: totalEsperado, obtenido: doc.total } });
      }
    }
  }

  if (!esFactura && esEntero(doc.iva) && esEntero(doc.total)) {
    const ivaBoleta = Math.round((doc.total * 19) / 119);
    // Un IVA en 0 puede ser una boleta exenta o un dato que la boleta no trae y el modelo rellenó con 0: no se puede distinguir, así que lo decide la revisión humana.
    if (doc.iva === 0 && doc.total > 0) {
      adv("IVA_EN_CERO", "El IVA está en 0. Revisa si la boleta es exenta o si simplemente no trae IVA.", { campo: "iva", esperado: ivaBoleta, obtenido: 0 });
    } else if (!cerca(doc.iva, ivaBoleta, 1)) {
      err("IVA_NO_CUADRA", `El IVA (${doc.iva}) no corresponde al total (${doc.total}): debería ser ${ivaBoleta}.`, { campo: "iva", esperado: ivaBoleta, obtenido: doc.iva, datos: { esperado: ivaBoleta, obtenido: doc.iva } });
    }
  }

  return { ok: errores.length === 0, errores, advertencias, sugerencias: sugerirNeto(doc, errores, esFactura) };
}

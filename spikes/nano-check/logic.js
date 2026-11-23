(function (root) {
  function aEntero(valor) {
    if (valor === null || valor === undefined || valor === "") return null;
    if (typeof valor === "number") return valor;
    const limpio = String(valor).replace(/[^\d,.\-]/g, "");
    if (limpio === "") return null;
    if (/^-?\d{1,3}(\.\d{3})+$/.test(limpio)) return parseInt(limpio.replace(/\./g, ""), 10);
    if (/^-?\d+$/.test(limpio)) return parseInt(limpio, 10);
    const n = Number(limpio.replace(",", "."));
    return Number.isNaN(n) ? null : n;
  }

  function normalizarFecha(valor) {
    if (!valor) return null;
    const s = String(valor).trim();
    let a, m, d;
    let r = /(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/.exec(s);
    if (r) { d = +r[1]; m = +r[2]; a = +r[3]; }
    else {
      r = /(\d{4})-(\d{2})-(\d{2})/.exec(s);
      if (!r) return null;
      a = +r[1]; m = +r[2]; d = +r[3];
    }
    const f = new Date(Date.UTC(a, m - 1, d));
    if (f.getUTCFullYear() !== a || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null;
    return String(a).padStart(4, "0") + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  }

  function normalizarRut(valor) {
    if (!valor) return null;
    const r = /(\d[\d.]*)\s*-\s*([\dkK])/.exec(String(valor));
    if (!r) {
      const limpio = String(valor).replace(/^\s*r\.?\s*u\.?\s*t\.?\s*:?\s*/i, "").trim();
      return limpio === "" ? null : limpio;
    }
    return r[1].replace(/\./g, "") + "-" + r[2].toUpperCase();
  }

  function dvRut(cuerpo) {
    let suma = 0;
    let factor = 2;
    for (let i = cuerpo.length - 1; i >= 0; i--) {
      suma += parseInt(cuerpo[i], 10) * factor;
      factor = factor === 7 ? 2 : factor + 1;
    }
    const resto = 11 - (suma % 11);
    if (resto === 11) return "0";
    if (resto === 10) return "K";
    return String(resto);
  }

  function rutValido(rut) {
    if (!rut) return false;
    const r = /^(\d+)-([\dK])$/.exec(rut);
    if (!r) return false;
    return dvRut(r[1]) === r[2];
  }

  function texto(valor) {
    if (valor === null || valor === undefined) return null;
    const s = String(valor).trim();
    return s === "" ? null : s;
  }

  function normalizarDocumento(crudo) {
    const c = crudo || {};
    const items = Array.isArray(c.items) ? c.items : [];
    const impuestos = Array.isArray(c.impuestosAdicionales) ? c.impuestosAdicionales : [];
    return {
      tipoDocumento: c.tipoDocumento || "otro",
      emisor: texto(c.emisor),
      rutEmisor: normalizarRut(c.rutEmisor),
      receptor: texto(c.receptor),
      folio: texto(c.folio),
      fecha: normalizarFecha(c.fecha),
      items: items.map(function (it) {
        return {
          codigo: texto(it.codigo),
          descripcion: texto(it.descripcion) || "",
          cantidad: aEntero(it.cantidad),
          precioUnitario: aEntero(it.precioUnitario),
          subtotal: aEntero(it.subtotal),
          descuento: aEntero(it.descuento),
          flete: aEntero(it.flete),
          netoLinea: aEntero(it.netoLinea),
          impuestoEspecifico: aEntero(it.impuestoEspecifico)
        };
      }),
      neto: aEntero(c.neto),
      exento: aEntero(c.exento),
      depositoEnvases: aEntero(c.depositoEnvases),
      iva: aEntero(c.iva),
      impuestosAdicionales: impuestos.map(function (i) {
        return { nombre: texto(i.nombre) || "", monto: aEntero(i.monto) };
      }).filter(function (i) {
        return i.monto !== null && i.monto !== 0;
      }),
      total: aEntero(c.total),
      categoria: c.categoria || "otro"
    };
  }

  function validarDocumento(doc, opciones) {
    const hoy = (opciones && opciones.hoy) || new Date();
    const errores = [];
    const advertencias = [];
    const cero = function (v) { return v === null || v === undefined ? 0 : v; };
    const cerca = function (a, b, tol) { return Math.abs(a - b) <= tol; };
    const err = function (codigo, mensaje, extra) { errores.push(Object.assign({ codigo: codigo, mensaje: mensaje }, extra || {})); };
    const adv = function (codigo, mensaje, extra) { advertencias.push(Object.assign({ codigo: codigo, mensaje: mensaje }, extra || {})); };
    const tieneDatosTributarios = Number.isInteger(doc.neto) && doc.neto > 0 && Number.isInteger(doc.iva);
    const esFactura = doc.tipoDocumento === "factura" || tieneDatosTributarios;
    if (doc.tipoDocumento !== "factura" && tieneDatosTributarios) {
      adv("TIPO_INCOHERENTE", "El documento trae neto e IVA pero se leyó como '" + doc.tipoDocumento + "'. Se aplicaron las reglas de factura.", { campo: "tipoDocumento" });
    }
    if (doc.folio !== null && /^0+$/.test(doc.folio)) {
      adv("FOLIO_SOSPECHOSO", "El folio está formado solo por ceros.", { campo: "folio" });
    }

    if (!(doc.total > 0)) err("CAMPO_OBLIGATORIO", "Falta el total.", { campo: "total" });
    if (!doc.tipoDocumento) err("CAMPO_OBLIGATORIO", "Falta el tipo de documento.", { campo: "tipoDocumento" });
    if (esFactura) {
      ["rutEmisor", "folio", "neto", "iva"].forEach(function (campo) {
        if (doc[campo] === null || doc[campo] === undefined) err("CAMPO_OBLIGATORIO", "Falta " + campo + " en la factura.", { campo: campo });
      });
    }

    if (doc.fecha === null) {
      err("FECHA_INVALIDA", "La fecha no es válida.", { campo: "fecha" });
    } else {
      const f = new Date(doc.fecha + "T00:00:00Z");
      const limite = new Date(hoy.getTime() + 24 * 3600 * 1000);
      if (f > limite || f.getUTCFullYear() < 2000) err("FECHA_INVALIDA", "La fecha está fuera de rango.", { campo: "fecha" });
    }

    if (doc.rutEmisor !== null && !rutValido(doc.rutEmisor)) err("RUT_INVALIDO", "El dígito verificador del RUT no coincide.", { campo: "rutEmisor" });

    const montos = [["neto", doc.neto], ["exento", doc.exento], ["depositoEnvases", doc.depositoEnvases], ["iva", doc.iva], ["total", doc.total]];
    doc.items.forEach(function (it, i) {
      ["cantidad", "precioUnitario", "subtotal", "descuento", "flete", "netoLinea", "impuestoEspecifico"].forEach(function (k) {
        montos.push(["items[" + i + "]." + k, it[k]]);
      });
    });
    doc.impuestosAdicionales.forEach(function (imp, i) { montos.push(["impuestosAdicionales[" + i + "].monto", imp.monto]); });
    montos.forEach(function (par) {
      if (par[1] !== null && par[1] !== undefined && !Number.isInteger(par[1])) err("MONTO_NO_ENTERO", "El monto " + par[0] + " no es un entero (" + par[1] + ").", { campo: par[0], obtenido: par[1] });
    });

    if (esFactura && doc.items.length === 0) err("SIN_ITEMS", "La factura no tiene líneas de detalle.");

    if (doc.items.length > 0) {
      const usaNetoLinea = doc.items.every(function (it) { return Number.isInteger(it.netoLinea); });
      const suma = doc.items.reduce(function (acc, it) { return acc + cero(usaNetoLinea ? it.netoLinea : it.subtotal); }, 0);
      const objetivo = esFactura ? doc.neto : doc.total;
      if (objetivo !== null && objetivo !== undefined) {
        const tol = Math.max(1, doc.items.length);
        if (!cerca(suma, objetivo, tol)) err("SUMA_ITEMS", "La suma de los ítems (" + suma + ") no coincide con " + (esFactura ? "el neto" : "el total") + " (" + objetivo + ").", { esperado: objetivo, obtenido: suma });
      }
      doc.items.forEach(function (it, i) {
        if (Number.isInteger(it.cantidad) && Number.isInteger(it.precioUnitario) && Number.isInteger(it.subtotal)) {
          if (!cerca(it.cantidad * it.precioUnitario, it.subtotal, 1)) adv("LINEA_NO_CUADRA", "Línea " + (i + 1) + ": " + it.cantidad + " × " + it.precioUnitario + " no es " + it.subtotal + ".", { esperado: it.cantidad * it.precioUnitario, obtenido: it.subtotal });
        }
        if (Number.isInteger(it.subtotal) && Number.isInteger(it.netoLinea)) {
          const esperado = it.subtotal - cero(it.descuento) + cero(it.flete);
          if (!cerca(esperado, it.netoLinea, 1)) adv("NETO_LINEA_NO_CUADRA", "Línea " + (i + 1) + ": subtotal − descuento + flete da " + esperado + " y el neto de línea dice " + it.netoLinea + ".", { esperado: esperado, obtenido: it.netoLinea });
        }
      });
    }

    if (esFactura && Number.isInteger(doc.neto) && Number.isInteger(doc.iva)) {
      const ivaEsperado = Math.round(doc.neto * 0.19);
      if (!cerca(doc.iva, ivaEsperado, 1)) err("IVA_NO_CUADRA", "El IVA (" + doc.iva + ") no es el 19% del neto (" + ivaEsperado + ").", { esperado: ivaEsperado, obtenido: doc.iva });
      if (Number.isInteger(doc.total)) {
        const adicionales = doc.impuestosAdicionales.reduce(function (acc, i) { return acc + cero(i.monto); }, 0);
        const totalEsperado = doc.neto + cero(doc.exento) + cero(doc.depositoEnvases) + doc.iva + adicionales;
        if (!cerca(doc.total, totalEsperado, 1)) err("TOTAL_NO_CUADRA", "El total (" + doc.total + ") no coincide con neto + exento + envases + IVA + otros impuestos (" + totalEsperado + ").", { esperado: totalEsperado, obtenido: doc.total });
      }
    }

    if (!esFactura && Number.isInteger(doc.iva) && Number.isInteger(doc.total)) {
      const ivaBoleta = Math.round(doc.total * 19 / 119);
      if (!cerca(doc.iva, ivaBoleta, 1)) err("IVA_NO_CUADRA", "El IVA (" + doc.iva + ") no corresponde al total (" + doc.total + "): debería ser " + ivaBoleta + ".", { esperado: ivaBoleta, obtenido: doc.iva });
    }

    const sugerencias = [];
    const falloSuma = errores.some(function (e) { return e.codigo === "SUMA_ITEMS"; });
    if (esFactura && falloSuma && Number.isInteger(doc.iva) && doc.items.length > 0 && doc.items.every(function (it) { return Number.isInteger(it.netoLinea); })) {
      const candidato = doc.items.reduce(function (acc, it) { return acc + it.netoLinea; }, 0);
      const ivaCuadra = cerca(doc.iva, Math.round(candidato * 0.19), 1);
      let totalCuadra = true;
      if (Number.isInteger(doc.total)) {
        const adicionales = doc.impuestosAdicionales.reduce(function (acc, i) { return acc + cero(i.monto); }, 0);
        totalCuadra = cerca(doc.total, candidato + cero(doc.exento) + cero(doc.depositoEnvases) + doc.iva + adicionales, 1);
      }
      if (ivaCuadra && totalCuadra && candidato !== doc.neto) {
        sugerencias.push({
          campo: "neto",
          actual: doc.neto,
          sugerido: candidato,
          mensaje: "El neto probablemente es " + candidato + " (no " + doc.neto + "): coincide con la suma de las líneas, con el IVA y con el total."
        });
      }
    }

    return { ok: errores.length === 0, errores: errores, advertencias: advertencias, sugerencias: sugerencias };
  }

  function sinTildes(s) {
    return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9% ]/g, " ").replace(/\s+/g, " ").trim();
  }

  function claveDeEncabezado(encabezado) {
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

  function tablaAItems(tabla) {
    const avisos = [];
    const encabezados = tabla && Array.isArray(tabla.encabezados) ? tabla.encabezados : [];
    const filas = tabla && Array.isArray(tabla.filas) ? tabla.filas : [];
    const claves = encabezados.map(claveDeEncabezado);
    if (claves.every(function (c) { return c === null; })) avisos.push("No se reconoció ningún encabezado de columna.");
    const items = filas.map(function (fila, n) {
      const celdas = Array.isArray(fila) ? fila : [];
      if (celdas.length !== encabezados.length) avisos.push("La fila " + (n + 1) + " tiene " + celdas.length + " celdas y hay " + encabezados.length + " encabezados.");
      const item = {};
      claves.forEach(function (clave, i) {
        if (!clave || celdas[i] === undefined) return;
        const valor = celdas[i];
        if (clave === "cantidad") {
          const antes = String(valor).split("/")[0];
          item.cantidad = aEntero(antes);
        } else if (clave === "descripcion" || clave === "codigo") {
          item[clave] = valor;
        } else {
          item[clave] = aEntero(valor);
        }
      });
      return item;
    });
    return { items: items, avisos: avisos };
  }

  const api = {
    tablaAItems: tablaAItems,
    claveDeEncabezado: claveDeEncabezado,
    aEntero: aEntero,
    normalizarFecha: normalizarFecha,
    normalizarRut: normalizarRut,
    rutValido: rutValido,
    normalizarDocumento: normalizarDocumento,
    validarDocumento: validarDocumento
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FacturinLogic = api;
})(typeof self !== "undefined" ? self : this);

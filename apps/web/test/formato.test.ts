import type { Hallazgo, Validacion } from "@facturin/core";
import {
  estadoValidacion,
  fecha,
  hallazgosDelCampo,
  pesos,
  resumenRevision,
  rut,
  textoHallazgo,
  textoSugerencia,
} from "../src/features/app/lib/formato";

const vacia: Validacion = { ok: true, errores: [], advertencias: [], sugerencias: [] };

describe("pesos", () => {
  test("separa los miles con punto, también con 4 dígitos", () => {
    expect(pesos(3965)).toBe("$3.965");
    expect(pesos(16511)).toBe("$16.511");
    expect(pesos(1236640)).toBe("$1.236.640");
  });
  test("cero, negativos y vacío", () => {
    expect(pesos(0)).toBe("$0");
    expect(pesos(-1500)).toBe("-$1.500");
    expect(pesos(null)).toBe("—");
  });
});

describe("fecha y rut", () => {
  test("fecha ISO a día-mes-año", () => {
    expect(fecha("2024-07-29")).toBe("29-07-2024");
    expect(fecha(null)).toBe("Sin fecha");
    expect(fecha("ayer")).toBe("ayer");
  });
  test("rut con puntos", () => {
    expect(rut("12345678-5")).toBe("12.345.678-5");
    expect(rut("7654321-K")).toBe("7.654.321-K");
    expect(rut(null)).toBe("—");
  });
});

describe("estadoValidacion", () => {
  test("errores, advertencias o nada", () => {
    expect(estadoValidacion(vacia)).toBe("cuadra");
    expect(estadoValidacion({ ...vacia, advertencias: [{ codigo: "FOLIO_SOSPECHOSO", mensaje: "" }] })).toBe("revisar");
    expect(estadoValidacion({ ...vacia, ok: false, errores: [{ codigo: "SUMA_ITEMS", mensaje: "" }] })).toBe("no-cuadra");
  });
});

describe("textoHallazgo", () => {
  test("suma de ítems contra el neto, con pesos", () => {
    const h: Hallazgo = { codigo: "SUMA_ITEMS", campo: "neto", mensaje: "x", esperado: 16613, obtenido: 16511 };
    expect(textoHallazgo(h)).toBe("Los ítems suman $16.511 y el neto dice $16.613.");
  });
  test("suma de ítems contra el total en una boleta", () => {
    const h: Hallazgo = { codigo: "SUMA_ITEMS", campo: "total", mensaje: "x", esperado: 30000, obtenido: 29000 };
    expect(textoHallazgo(h)).toBe("Los ítems suman $29.000 y el total dice $30.000.");
  });
  test("IVA de factura y de boleta", () => {
    expect(
      textoHallazgo({ codigo: "IVA_NO_CUADRA", campo: "iva", mensaje: "El IVA (3137) no es el 19% del neto (3156).", esperado: 3156, obtenido: 3137 }),
    ).toBe("El IVA dice $3.137 y el 19% del neto es $3.156.");
    expect(
      textoHallazgo({ codigo: "IVA_NO_CUADRA", campo: "iva", mensaje: "El IVA (100) no corresponde al total (30000): debería ser 4790.", esperado: 4790, obtenido: 100 }),
    ).toBe("El IVA dice $100 y según el total debería ser $4.790.");
  });
  test("total y neto de línea", () => {
    expect(textoHallazgo({ codigo: "TOTAL_NO_CUADRA", campo: "total", mensaje: "x", esperado: 20834, obtenido: 20732 })).toBe(
      "El total dice $20.732 y neto más IVA más otros impuestos da $20.834.",
    );
    expect(
      textoHallazgo({ codigo: "NETO_LINEA_NO_CUADRA", campo: "items[2].netoLinea", mensaje: "x", esperado: 3506, obtenido: 3416 }),
    ).toBe("Línea 3: subtotal menos descuento más flete da $3.506 y el neto de la línea dice $3.416.");
  });
  test("campo obligatorio con nombre legible", () => {
    expect(textoHallazgo({ codigo: "CAMPO_OBLIGATORIO", campo: "rutEmisor", mensaje: "Falta rutEmisor en la factura." })).toBe(
      "Falta el RUT del proveedor.",
    );
  });
  test("sin datos numéricos usa el mensaje del núcleo", () => {
    expect(textoHallazgo({ codigo: "RUT_INVALIDO", campo: "rutEmisor", mensaje: "El dígito verificador del RUT no coincide." })).toBe(
      "El dígito verificador del RUT no coincide.",
    );
  });
});

describe("textoSugerencia", () => {
  test("con pesos", () => {
    expect(textoSugerencia({ campo: "neto", actual: 16613, sugerido: 16511, mensaje: "x" })).toBe(
      "coincide con la suma de las líneas, con el IVA y con el total.",
    );
  });
});

describe("hallazgosDelCampo", () => {
  test("separa errores y advertencias de un campo", () => {
    const v: Validacion = {
      ok: false,
      errores: [{ codigo: "SUMA_ITEMS", campo: "neto", mensaje: "a" }, { codigo: "IVA_NO_CUADRA", campo: "iva", mensaje: "b" }],
      advertencias: [{ codigo: "NETO_LINEA_NO_CUADRA", campo: "items[2].netoLinea", mensaje: "c" }],
      sugerencias: [],
    };
    expect(hallazgosDelCampo(v, "neto").errores).toHaveLength(1);
    expect(hallazgosDelCampo(v, "items[2].netoLinea").advertencias).toHaveLength(1);
    expect(hallazgosDelCampo(v, "total").errores).toHaveLength(0);
  });
});

describe("resumenRevision", () => {
  test("montos por revisar y líneas para mirar", () => {
    const v: Validacion = {
      ok: false,
      errores: [
        { codigo: "SUMA_ITEMS", campo: "neto", mensaje: "" },
        { codigo: "IVA_NO_CUADRA", campo: "iva", mensaje: "" },
        { codigo: "TOTAL_NO_CUADRA", campo: "total", mensaje: "" },
      ],
      advertencias: [{ codigo: "NETO_LINEA_NO_CUADRA", campo: "items[2].netoLinea", mensaje: "" }],
      sugerencias: [],
    };
    expect(resumenRevision(v)).toBe("Hay 3 montos por revisar y 1 línea para mirar");
  });
  test("datos que no son montos y una sola advertencia", () => {
    const v: Validacion = {
      ok: false,
      errores: [{ codigo: "FECHA_INVALIDA", campo: "fecha", mensaje: "" }],
      advertencias: [{ codigo: "FOLIO_SOSPECHOSO", campo: "folio", mensaje: "" }],
      sugerencias: [],
    };
    expect(resumenRevision(v)).toBe("Hay 1 dato por revisar y 1 dato para mirar");
  });
  test("todo cuadra", () => {
    expect(resumenRevision(vacia)).toBe("La lectura cuadra");
  });
});

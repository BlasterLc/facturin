import { mensajeDe, type Hallazgo, type Validacion } from "@facturin/core";
import { en } from "../src/features/app/idiomas/en";
import { es } from "../src/features/app/idiomas/es";
import { estadoValidacion, fecha, hallazgosDelCampo, pesos, resumenRevision, rut } from "../src/features/app/lib/formato";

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

describe("hallazgos en el idioma de la pantalla", () => {
  test("mensajeDe del núcleo devuelve texto distinto en español e inglés", () => {
    const h: Hallazgo = { codigo: "CAMPO_OBLIGATORIO", campo: "total", mensaje: "Falta el total.", datos: { campo: "total" } };
    expect(mensajeDe(h, "es")).not.toBe(mensajeDe(h, "en"));
    expect(mensajeDe(h, "en")).toContain("total");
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
    expect(resumenRevision(v, es)).toBe("Hay 3 montos por revisar y 1 línea para mirar");
    expect(resumenRevision(v, en)).toBe("There are 3 amounts to review and 1 line to look at");
  });
  test("datos que no son montos y una sola advertencia", () => {
    const v: Validacion = {
      ok: false,
      errores: [{ codigo: "FECHA_INVALIDA", campo: "fecha", mensaje: "" }],
      advertencias: [{ codigo: "FOLIO_SOSPECHOSO", campo: "folio", mensaje: "" }],
      sugerencias: [],
    };
    expect(resumenRevision(v, es)).toBe("Hay 1 dato por revisar y 1 dato para mirar");
  });
  test("todo cuadra", () => {
    expect(resumenRevision(vacia, es)).toBe("La lectura cuadra");
  });
});

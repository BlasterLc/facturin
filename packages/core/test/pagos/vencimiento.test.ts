import { calcularVencimiento, fechaLocal, sugerirPago } from "../../src";
import type { DocumentoExtraido } from "../../src";
import { facturaReal } from "../fixtures/documentos";

const doc = (c: Partial<DocumentoExtraido>): DocumentoExtraido => ({ ...facturaReal, fecha: "2026-11-24", ...c });

describe("vencimiento", () => {
  test.each([
    ["2026-11-24", 30, "2026-12-24"],
    ["2026-11-24", 60, "2027-01-23"],
    ["2027-01-31", 30, "2027-03-02"],
    ["2028-02-28", 1, "2028-02-29"],
    ["2026-11-24", 0, "2026-11-24"],
  ])("%s + %i días", (fecha, dias, esperado) => {
    expect(calcularVencimiento(fecha, dias)).toBe(esperado);
  });

  test.each([
    ["2026-02-30", 30],
    ["24-11-2026", 30],
    ["2026-11-24", -1],
    ["2026-11-24", 1.5],
  ])("rechaza %s, %p", (fecha, dias) => {
    expect(calcularVencimiento(fecha, dias)).toBeNull();
  });

  test("fechaLocal usa la fecha del equipo, no UTC", () => {
    expect(fechaLocal(new Date(2026, 10, 24, 23, 44))).toBe("2026-11-24");
    expect(fechaLocal(new Date(2027, 0, 5, 0, 1))).toBe("2027-01-05");
  });
});

describe("plazo sugerido", () => {
  test("el vencimiento impreso manda y el plazo sale de las fechas", () => {
    expect(sugerirPago(doc({ fechaVencimiento: "2027-01-05", plazoDias: 30 }), 60)).toEqual({
      origen: "factura", plazoDias: 42, vencimiento: "2027-01-05",
    });
  });

  test("nunca sugiere contado con un vencimiento posterior a la emisión", () => {
    expect(sugerirPago(doc({ fechaVencimiento: "2026-12-24", plazoDias: 0 }), null)).toEqual({
      origen: "factura", plazoDias: 30, vencimiento: "2026-12-24",
    });
  });

  test("vencimiento igual a la emisión es contado", () => {
    expect(sugerirPago(doc({ fechaVencimiento: "2026-11-24" }), 30)).toEqual({
      origen: "factura", plazoDias: 0, vencimiento: "2026-11-24",
    });
  });

  test("sin fecha de emisión el vencimiento impreso no trae plazo", () => {
    expect(sugerirPago(doc({ fecha: null, fechaVencimiento: "2026-12-24", plazoDias: 0 }), 30)).toEqual({
      origen: "factura", plazoDias: null, vencimiento: "2026-12-24",
    });
  });

  test("acepta un vencimiento impreso a 365 días", () => {
    expect(sugerirPago(doc({ fechaVencimiento: "2027-11-24" }), null)).toEqual({
      origen: "factura", plazoDias: 365, vencimiento: "2027-11-24",
    });
  });

  test.each(["2027-11-25", "2062-12-01"])("ignora un vencimiento a más de un año (%s)", (fechaVencimiento) => {
    expect(sugerirPago(doc({ fechaVencimiento, plazoDias: 30 }), null)).toEqual({
      origen: "condicion", plazoDias: 30, vencimiento: "2026-12-24",
    });
  });

  test("un vencimiento anterior a la emisión se ignora", () => {
    expect(sugerirPago(doc({ fechaVencimiento: "2026-01-05" }), 60)).toEqual({
      origen: "proveedor", plazoDias: 60, vencimiento: "2027-01-23",
    });
  });

  test("la condición leída gana al plazo recordado, y contado es 0", () => {
    expect(sugerirPago(doc({ plazoDias: 0 }), 60)).toEqual({ origen: "condicion", plazoDias: 0, vencimiento: "2026-11-24" });
  });

  test("sin fecha de emisión hay plazo pero no vencimiento", () => {
    expect(sugerirPago(doc({ fecha: null }), 30)).toEqual({ origen: "proveedor", plazoDias: 30, vencimiento: null });
  });

  test("sin datos no sugiere", () => {
    expect(sugerirPago(doc({}), null)).toEqual({ origen: "ninguno", plazoDias: null, vencimiento: null });
  });
});

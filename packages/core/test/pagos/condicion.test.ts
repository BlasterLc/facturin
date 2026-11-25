import { normalizarDocumento, plazoDesdeCondicion } from "../../src";
import { esquemaDocumento } from "../../src/firebase/esquema";

describe("plazo desde la condición de pago", () => {
  test.each([
    ["Contado", 0],
    ["Efectivo / Pago Electrónico", 0],
    ["Cuenta corriente 30 días", 30],
    ["CREDITO 60 DIAS", 60],
    ["30 dias", 30],
  ])("%s", (texto, dias) => {
    expect(plazoDesdeCondicion(texto)).toBe(dias);
  });

  test.each(["Crédito", "30/60 días", "30 y 60 días", "400 días", "Cheque 30", "", null, 30])("no adivina %p", (texto) => {
    expect(plazoDesdeCondicion(texto)).toBeNull();
  });
});

describe("normalización de la condición y el vencimiento", () => {
  test("interpreta ambos", () => {
    expect(
      normalizarDocumento({ condicionPago: "Cuenta corriente 30 días", fechaVencimiento: "06-Febrero-2026" }),
    ).toMatchObject({ plazoDias: 30, fechaVencimiento: "2026-02-06" });
  });

  test("contado queda como 0", () => {
    expect(normalizarDocumento({ condicionPago: "Contado" }).plazoDias).toBe(0);
  });

  test("sin datos legibles no agrega las claves", () => {
    const documento = normalizarDocumento({ condicionPago: "Crédito", fechaVencimiento: "pronto" });
    expect(documento).not.toHaveProperty("plazoDias");
    expect(documento).not.toHaveProperty("fechaVencimiento");
  });
});

describe("esquema de lectura", () => {
  test("pide la condición y el vencimiento sin exigirlos", () => {
    expect(esquemaDocumento.properties).toHaveProperty("condicionPago");
    expect(esquemaDocumento.properties).toHaveProperty("fechaVencimiento");
    expect(esquemaDocumento.required).not.toContain("condicionPago");
    expect(esquemaDocumento.required).not.toContain("fechaVencimiento");
  });
});

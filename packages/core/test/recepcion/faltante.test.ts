import { crearDiferencia, montoFaltante } from "../../src";
import type { ItemDocumento } from "../../src";

const item = (c: Partial<ItemDocumento>): ItemDocumento => ({
  codigo: null, descripcion: "Producto", cantidad: null, precioUnitario: null, subtotal: null,
  descuento: null, flete: null, netoLinea: null, impuestoEspecifico: null, ...c,
});

describe("monto aproximado de lo que falta", () => {
  test("proporcional con IVA sobre el neto de línea", () => {
    expect(montoFaltante(item({ cantidad: 12, netoLinea: 24120 }), 10)).toBe(4784);
  });

  test("el impuesto específico se suma sin IVA", () => {
    const linea = item({ cantidad: 2, netoLinea: 4422, impuestoEspecifico: 746 });
    expect(montoFaltante(linea, 1)).toBe(3004);
    expect(montoFaltante(linea, 0)).toBe(6008);
  });

  test("sin neto de línea usa subtotal − descuento + flete", () => {
    expect(montoFaltante(item({ cantidad: 2, subtotal: 5182, descuento: 1036, flete: 276 }), 0)).toBe(5262);
  });

  test("sin subtotal usa cantidad × precio", () => {
    expect(montoFaltante(item({ cantidad: 3, precioUnitario: 1000 }), 2)).toBe(1190);
  });

  test("sin base no hay monto", () => {
    expect(montoFaltante(item({ cantidad: 3 }), 1)).toBeNull();
  });

  test("todo recibido es 0; cantidad 0 es null", () => {
    expect(montoFaltante(item({ cantidad: 3, netoLinea: 300 }), 3)).toBe(0);
    expect(montoFaltante(item({ cantidad: 0, netoLinea: 300 }), 0)).toBeNull();
  });

  test("sin cantidad: no llegó vale la línea completa; llegó vale 0", () => {
    expect(montoFaltante(item({ netoLinea: 1000 }), 0)).toBe(1190);
    expect(montoFaltante(item({ netoLinea: 1000 }), 1)).toBe(0);
  });
});

describe("diferencia de la recepción", () => {
  test("copia descripción, cantidad y monto", () => {
    expect(crearDiferencia([item({ descripcion: "Aceite", cantidad: 12, netoLinea: 24120 })], 0, 10, "falta")).toEqual({
      indice: 0, descripcion: "Aceite", facturado: 12, recibido: 10, motivo: "falta", montoAproximado: 4784,
    });
  });

  test("no hay diferencia si llegó todo, ni sin cantidad cuando llegó", () => {
    expect(crearDiferencia([item({ cantidad: 3 })], 0, 3, "falta")).toBeNull();
    expect(crearDiferencia([item({})], 0, 1, "falta")).toBeNull();
  });

  test("sin cantidad y no llegó es una diferencia", () => {
    expect(crearDiferencia([item({ netoLinea: 1000 })], 0, 0, "danado")).toEqual({
      indice: 0, descripcion: "Producto", facturado: null, recibido: 0, motivo: "danado", montoAproximado: 1190,
    });
  });

  test.each([-1, 4, Number.NaN])("rechaza recibido %p", (recibido) => {
    expect(() => crearDiferencia([item({ cantidad: 3 })], 0, recibido, "falta")).toThrow(RangeError);
  });

  test("rechaza un índice sin ítem", () => {
    expect(() => crearDiferencia([], 0, 0, "falta")).toThrow(RangeError);
  });
});

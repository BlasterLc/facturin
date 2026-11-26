import { parsearMonto } from "../src/features/app/lib/monto";

describe("parsearMonto", () => {
  test("lee montos con o sin signo y separador de miles", () => {
    expect(parsearMonto("3965")).toBe(3965);
    expect(parsearMonto("$ 33.945")).toBe(33945);
    expect(parsearMonto("-1.500")).toBe(-1500);
    expect(parsearMonto("0")).toBe(0);
  });
  test("los puntos mal puestos nunca producen decimales", () => {
    expect(parsearMonto("11.9006990")).toBe(119006990);
    expect(parsearMonto("1.50")).toBe(150);
  });
  test("descarta lo que viene después de la coma decimal", () => {
    expect(parsearMonto("1190,5")).toBe(1190);
    expect(parsearMonto("1.190,")).toBe(1190);
  });
  test("sin dígitos no hay monto", () => {
    expect(parsearMonto("")).toBeNull();
    expect(parsearMonto("$")).toBeNull();
    expect(parsearMonto("-")).toBeNull();
    expect(parsearMonto(",5")).toBeNull();
  });
});

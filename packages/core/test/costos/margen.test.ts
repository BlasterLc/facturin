import { margenPct, sugerirPrecioVenta } from "../../src/costos/margen";

describe("margenPct", () => {
  it("calcula el margen sobre el precio de venta sin IVA, con 1 decimal", () => {
    expect(margenPct(980, 1490)).toBe(21.7);
    expect(margenPct(1060, 1490)).toBe(15.3);
  });
  it("devuelve null si el precio o el costo no son positivos", () => {
    expect(margenPct(980, 0)).toBeNull();
    expect(margenPct(0, 1490)).toBeNull();
    expect(margenPct(-5, 1490)).toBeNull();
  });
});

describe("sugerirPrecioVenta", () => {
  it("agrega el margen objetivo y el IVA, redondeando hacia arriba a múltiplos de 10", () => {
    expect(sugerirPrecioVenta(1060, 25)).toBe(1690);
    expect(sugerirPrecioVenta(1060, 0)).toBe(1270);
  });
  it("devuelve null con margen fuera de [0, 95] o costo no positivo", () => {
    expect(sugerirPrecioVenta(1060, 100)).toBeNull();
    expect(sugerirPrecioVenta(1060, -1)).toBeNull();
    expect(sugerirPrecioVenta(0, 25)).toBeNull();
  });
});

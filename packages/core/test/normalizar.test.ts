import { aEntero, normalizarFecha, normalizarRut, rutValido } from "../src/normalizar";

describe("aEntero", () => {
  it("convierte montos chilenos a enteros", () => {
    expect(aEntero("$ 3.965")).toBe(3965);
    expect(aEntero("33.945")).toBe(33945);
  });
  it("no corrige un decimal", () => {
    expect(aEntero(3.965)).toBe(3.965);
  });
  it("devuelve null para vacíos", () => {
    expect(aEntero("")).toBeNull();
    expect(aEntero(null)).toBeNull();
  });
});

describe("normalizarFecha", () => {
  it("normaliza distintos formatos a ISO", () => {
    expect(normalizarFecha("29-07-2024")).toBe("2024-07-29");
    expect(normalizarFecha("29.07.2024")).toBe("2024-07-29");
    expect(normalizarFecha("29/07/2024")).toBe("2024-07-29");
    expect(normalizarFecha("2024-07-29")).toBe("2024-07-29");
  });
  it("rechaza fechas inválidas", () => {
    expect(normalizarFecha("31/02/2024")).toBeNull();
    expect(normalizarFecha("abc")).toBeNull();
  });
});

describe("normalizarRut", () => {
  it("normaliza un RUT con prefijo y puntos", () => {
    expect(normalizarRut("R.U.T.: 12.345.678-5")).toBe("12345678-5");
  });
  it("conserva un RUT mal leído para marcarlo como inválido", () => {
    expect(normalizarRut("R.U.T.: 77.272.423-F")).toBe("77.272.423-F");
  });
  it("devuelve null para null", () => {
    expect(normalizarRut(null)).toBeNull();
  });
});

describe("rutValido", () => {
  it("valida el dígito verificador", () => {
    expect(rutValido("12345678-5")).toBe(true);
    expect(rutValido("12345678-9")).toBe(false);
    expect(rutValido("77.272.423-F")).toBe(false);
    expect(rutValido(null)).toBe(false);
  });
});

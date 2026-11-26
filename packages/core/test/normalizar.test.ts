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
  it("entiende fechas escritas con el mes en español", () => {
    expect(normalizarFecha("4 de marzo del 2020")).toBe("2020-03-04");
    expect(normalizarFecha("4 de marzo de 2020")).toBe("2020-03-04");
    expect(normalizarFecha("Emisión: 4 de Marzo del 2020")).toBe("2020-03-04");
    expect(normalizarFecha("29 de julio de 2024")).toBe("2024-07-29");
    expect(normalizarFecha("04 mar 2020")).toBe("2020-03-04");
    expect(normalizarFecha("4-mar-2020")).toBe("2020-03-04");
    expect(normalizarFecha("15 SEPT 2023")).toBe("2023-09-15");
    expect(normalizarFecha("1 de setiembre de 2023")).toBe("2023-09-01");
    expect(normalizarFecha("31 de diciembre de 2024")).toBe("2024-12-31");
  });
  it("lee primero el día y entiende el año de dos dígitos", () => {
    expect(normalizarFecha("07/05/2020")).toBe("2020-05-07");
    expect(normalizarFecha("07/05/20")).toBe("2020-05-07");
    expect(normalizarFecha("29-07-24")).toBe("2024-07-29");
    expect(normalizarFecha("Emisión: 29.07.24")).toBe("2024-07-29");
  });
  it("no toma como año corto un número incompleto o más largo", () => {
    expect(normalizarFecha("31/02/24")).toBeNull();
    expect(normalizarFecha("29/07/202")).toBeNull();
    expect(normalizarFecha("129/07/24")).toBeNull();
    expect(normalizarFecha("2024-13-01")).toBeNull();
  });
  it("rechaza fechas en texto incompletas o imposibles", () => {
    expect(normalizarFecha("31 de febrero de 2024")).toBeNull();
    expect(normalizarFecha("4 de marzo")).toBeNull();
    expect(normalizarFecha("4 de foo del 2020")).toBeNull();
    expect(normalizarFecha("4 de ma del 2020")).toBeNull();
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

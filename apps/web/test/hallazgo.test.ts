import { textoHallazgo } from "../src/features/app/lib/hallazgo";

describe("textoHallazgo", () => {
  it("sin datos cae al mensaje guardado en vez de dejar marcadores", () => {
    const h = { codigo: "CAMPO_OBLIGATORIO", mensaje: "Falta un campo obligatorio: total." };
    expect(textoHallazgo(h, "es")).toBe("Falta un campo obligatorio: total.");
    expect(textoHallazgo({ ...h, datos: { campo: "neto" } }, "es")).toBe("Falta un campo obligatorio: neto.");
  });
  it("código desconocido devuelve el código", () => {
    expect(textoHallazgo({ codigo: "XYZ" }, "es")).toBe("XYZ");
  });
});

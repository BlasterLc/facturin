import { faltaInternetParaLeer } from "../../src/features/app/logica/sinConexion";

describe("faltaInternetParaLeer", () => {
  it("con conexión no avisa", () => {
    expect(faltaInternetParaLeer(true, "no-soportado")).toBe(false);
  });

  it("sin conexión no avisa si el equipo lee por su cuenta", () => {
    expect(faltaInternetParaLeer(false, "activa")).toBe(false);
  });

  it.each(["no-soportado", "no-disponible", "falta-activar", "descargando"] as const)(
    "sin conexión avisa si la lectura local está «%s»",
    (estado) => {
      expect(faltaInternetParaLeer(false, estado)).toBe(true);
    },
  );

  it("mientras revisa el equipo todavía no avisa", () => {
    expect(faltaInternetParaLeer(false, null)).toBe(false);
  });
});

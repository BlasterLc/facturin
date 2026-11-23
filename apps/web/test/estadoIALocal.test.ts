import { estadoIALocal } from "../src/lib/estadoIALocal";

describe("estadoIALocal", () => {
  test("available: IA local activa", () => {
    const r = estadoIALocal("available");
    expect(r.estado).toBe("activa");
    expect(r.puedeActivar).toBe(false);
    expect(r.texto).toBe("IA local activa");
  });

  test("downloadable: falta activarla y se puede activar", () => {
    const r = estadoIALocal("downloadable");
    expect(r.estado).toBe("falta-activar");
    expect(r.puedeActivar).toBe(true);
    expect(r.texto).toBe("IA local disponible, falta activarla");
  });

  test("downloading: descargando el modelo", () => {
    const r = estadoIALocal("downloading");
    expect(r.estado).toBe("descargando");
    expect(r.texto).toContain("Descargando el modelo");
  });

  test("unavailable: se leerá en la nube con permiso", () => {
    const r = estadoIALocal("unavailable");
    expect(r.estado).toBe("no-disponible");
    expect(r.puedeActivar).toBe(false);
    expect(r.texto).toContain("se leerán en la nube");
    expect(r.texto).toContain("tu permiso");
  });

  test("undefined (sin API LanguageModel): no soportado", () => {
    const r = estadoIALocal(undefined);
    expect(r.estado).toBe("no-soportado");
    expect(r.puedeActivar).toBe(false);
    expect(r.texto).toContain("se leerán en la nube");
  });

  test("valor desconocido: no soportado, sin lanzar", () => {
    expect(() => estadoIALocal("algo-nuevo")).not.toThrow();
    const r = estadoIALocal("algo-nuevo");
    expect(r.estado).toBe("no-soportado");
    expect(r.puedeActivar).toBe(false);
  });
});

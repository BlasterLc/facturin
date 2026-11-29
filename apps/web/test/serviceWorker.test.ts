import { registrarServiceWorker } from "../src/lib/serviceWorker";

const navegadorCon = (register: jest.Mock) => ({ serviceWorker: { register } });

describe("registrarServiceWorker", () => {
  it("en producción registra /sw.js para todo el sitio, sin caché al buscar versiones", () => {
    const register = jest.fn(async () => ({}));
    registrarServiceWorker(true, navegadorCon(register));
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/", updateViaCache: "none" });
  });

  it("en desarrollo no registra nada", () => {
    const register = jest.fn(async () => ({}));
    registrarServiceWorker(false, navegadorCon(register));
    expect(register).not.toHaveBeenCalled();
  });

  it("en un navegador sin service workers no lanza", () => {
    expect(() => registrarServiceWorker(true, {})).not.toThrow();
  });

  it("si el registro falla, la app sigue y el rechazo queda atendido", async () => {
    const rechazo = Promise.reject(new Error("bloqueado"));
    const atrapar = jest.spyOn(rechazo, "catch");
    registrarServiceWorker(true, navegadorCon(jest.fn(() => rechazo)));
    expect(atrapar).toHaveBeenCalled();
    await new Promise((resolver) => setImmediate(resolver));
  });
});

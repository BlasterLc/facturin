import { crearInstalacion } from "../src/lib/instalacion";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/142.0 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1";

/** Una ventana mínima: recibe eventos y dice cómo se abrió la app. */
function ventana({ agente = ANDROID, comoApp = false, standalone = undefined as boolean | undefined } = {}) {
  return Object.assign(new EventTarget(), {
    navigator: { userAgent: agente, standalone },
    matchMedia: (consulta: string) => ({ matches: comoApp && consulta === "(display-mode: standalone)" }),
  });
}

/** El `beforeinstallprompt` de Chrome. */
function avisoDeChrome(prompt: () => Promise<unknown> = async () => ({ outcome: "dismissed" })) {
  return Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: jest.fn(prompt) });
}

describe("instalar la app", () => {
  it("sin aviso del navegador y fuera de iPhone no muestra nada", () => {
    expect(crearInstalacion(ventana()).estado()).toBe("nada");
  });

  it("cuando el navegador lo permite muestra el botón y frena su propio aviso", () => {
    const w = ventana();
    const instalacion = crearInstalacion(w);
    const avisar = jest.fn();
    instalacion.suscribir(avisar);
    const aviso = avisoDeChrome();
    w.dispatchEvent(aviso);
    expect(instalacion.estado()).toBe("boton");
    expect(aviso.defaultPrevented).toBe(true);
    expect(avisar).toHaveBeenCalledTimes(1);
  });

  it("un doble toque pide el diálogo una sola vez y el botón desaparece aunque se rechace", async () => {
    const w = ventana();
    const instalacion = crearInstalacion(w);
    const aviso = avisoDeChrome();
    w.dispatchEvent(aviso);
    await Promise.all([instalacion.instalar(), instalacion.instalar()]);
    expect(aviso.prompt).toHaveBeenCalledTimes(1);
    expect(instalacion.estado()).toBe("nada");
  });

  it("si el diálogo falla no lanza", async () => {
    const w = ventana();
    const instalacion = crearInstalacion(w);
    w.dispatchEvent(avisoDeChrome(async () => Promise.reject(new Error("no se pudo"))));
    await expect(instalacion.instalar()).resolves.toBeUndefined();
  });

  it("en iPhone explica cómo agregarla a la pantalla de inicio", () => {
    expect(crearInstalacion(ventana({ agente: IPHONE })).estado()).toBe("ios");
  });

  it.each([
    ["abierta a pantalla completa", { comoApp: true }],
    ["abierta desde la pantalla de inicio del iPhone", { agente: IPHONE, standalone: true }],
  ])("ya instalada (%s) no muestra nada, aunque llegue el aviso", (_caso, opciones) => {
    const w = ventana(opciones);
    const instalacion = crearInstalacion(w);
    w.dispatchEvent(avisoDeChrome());
    expect(instalacion.estado()).toBe("nada");
  });

  it("al terminar de instalarse deja de ofrecerlo", () => {
    const w = ventana();
    const instalacion = crearInstalacion(w);
    const avisar = jest.fn();
    w.dispatchEvent(avisoDeChrome());
    instalacion.suscribir(avisar);
    w.dispatchEvent(new Event("appinstalled"));
    expect(instalacion.estado()).toBe("nada");
    expect(avisar).toHaveBeenCalledTimes(1);
  });
});

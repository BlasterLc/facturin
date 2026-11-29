import { vigilarRecaptcha } from "../src/lib/recaptcha";

const CARGADOR = "https://www.google.com/recaptcha/enterprise.js?render=explicit";

/** Un `<script>` mínimo. */
function guion(src = "", atributos: Record<string, string> = src ? { src } : {}) {
  const g = {
    tagName: "SCRIPT",
    atributos,
    onload: null as null | (() => void),
    quitado: false,
    get src() {
      return g.atributos.src ?? "";
    },
    get attributes() {
      return Object.entries(g.atributos).map(([name, value]) => ({ name, value }));
    },
    setAttribute: (name: string, value: string) => void (g.atributos[name] = value),
    remove: () => void (g.quitado = true),
  };
  return g;
}

/** Una ventana que deja disparar errores de carga y la vuelta de la conexión. */
function ventana({ enLinea = false } = {}) {
  const agregados: ReturnType<typeof guion>[] = [];
  const oyentes: Record<string, Array<{ f: (e?: unknown) => void; captura: unknown; unaVez: boolean }>> = {};
  const w = {
    agregados,
    navigator: { onLine: enLinea },
    document: { createElement: () => guion(), head: { appendChild: (g: ReturnType<typeof guion>) => void agregados.push(g) } },
    addEventListener(tipo: string, f: (e?: unknown) => void, opciones?: boolean | { once?: boolean }) {
      (oyentes[tipo] ??= []).push({ f, captura: opciones === true, unaVez: typeof opciones === "object" && !!opciones.once });
    },
    setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
    emitir(tipo: string, evento?: unknown) {
      const actuales = oyentes[tipo] ?? [];
      oyentes[tipo] = actuales.filter((o) => !o.unaVez);
      actuales.forEach((o) => o.f(evento));
    },
    capturaErrores: () => (oyentes.error ?? []).every((o) => o.captura),
  };
  return w;
}

const falla = (w: ReturnType<typeof ventana>, g: unknown) => w.emitir("error", { target: g });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("vigilarRecaptcha", () => {
  it("escucha los errores de carga en fase de captura, que es donde llegan", () => {
    const w = ventana();
    vigilarRecaptcha(w);
    expect(w.capturaErrores()).toBe(true);
  });

  it("si el script falla sin conexión, lo vuelve a pedir al volver, con el mismo `onload`", () => {
    const w = ventana();
    vigilarRecaptcha(w);
    const original = guion(CARGADOR);
    original.onload = () => {};
    falla(w, original);
    jest.advanceTimersByTime(120_000);
    expect(w.agregados).toHaveLength(0);
    w.emitir("online");
    expect(w.agregados).toHaveLength(1);
    expect(w.agregados[0].src).toBe(CARGADOR);
    // Es el que avisa al SDK que ya puede pedir el token que estaba en espera.
    expect(w.agregados[0].onload).toBe(original.onload);
    expect(original.quitado).toBe(true);
  });

  it("con conexión reintenta a los 5 s y después cada vez más espaciado, hasta 60 s", () => {
    const w = ventana({ enLinea: true });
    vigilarRecaptcha(w);
    let actual = guion(CARGADOR);
    for (const espera of [5000, 10_000, 20_000, 40_000, 60_000, 60_000]) {
      const antes = w.agregados.length;
      falla(w, actual);
      jest.advanceTimersByTime(espera - 1);
      expect(w.agregados).toHaveLength(antes);
      jest.advanceTimersByTime(1);
      expect(w.agregados).toHaveLength(antes + 1);
      actual = w.agregados[antes];
    }
  });

  it("también repone el segundo script, el de gstatic, con sus atributos", () => {
    const w = ventana();
    vigilarRecaptcha(w);
    const atributos = { src: "https://www.gstatic.com/recaptcha/releases/x/recaptcha__es.js", integrity: "sha384-abc", crossorigin: "anonymous" };
    falla(w, guion(atributos.src, { ...atributos }));
    w.emitir("online");
    expect(w.agregados[0].atributos).toEqual(atributos);
  });

  it.each([
    ["un script ajeno", guion("https://facturin.test/_next/static/chunks/a.js")],
    ["una imagen", { tagName: "IMG", src: CARGADOR }],
    ["un error que no es de carga", null],
  ])("no hace nada con %s", (_caso, objetivo) => {
    const w = ventana({ enLinea: true });
    vigilarRecaptcha(w);
    falla(w, objetivo);
    jest.advanceTimersByTime(120_000);
    w.emitir("online");
    expect(w.agregados).toHaveLength(0);
  });
});

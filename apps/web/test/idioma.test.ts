import { fijarIdioma, obtenerIdioma } from "../src/lib/idioma";

type Almacen = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const global_ = globalThis as unknown as { localStorage?: Almacen };

function falso(inicial: Record<string, string> = {}): Almacen {
  const datos = { ...inicial };
  return { getItem: (k) => datos[k] ?? null, setItem: (k, v) => void (datos[k] = v) };
}

afterEach(() => {
  delete global_.localStorage;
});

describe("idioma de la interfaz", () => {
  it("sin preferencia guardada es inglés", () => {
    global_.localStorage = falso();
    expect(obtenerIdioma()).toBe("en");
  });

  it("sin localStorage (servidor) es inglés", () => {
    expect(obtenerIdioma()).toBe("en");
  });

  it("fijarIdioma guarda la preferencia", () => {
    global_.localStorage = falso();
    fijarIdioma("es");
    expect(obtenerIdioma()).toBe("es");
    fijarIdioma("en");
    expect(obtenerIdioma()).toBe("en");
  });

  it("un valor desconocido guardado cae a inglés", () => {
    global_.localStorage = falso({ "facturin.idioma": "fr" });
    expect(obtenerIdioma()).toBe("en");
  });

  it("un localStorage que lanza no rompe ni al leer ni al guardar", () => {
    global_.localStorage = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("bloqueado");
      },
    };
    expect(obtenerIdioma()).toBe("en");
    expect(() => fijarIdioma("es")).not.toThrow();
  });
});

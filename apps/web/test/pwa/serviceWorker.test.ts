import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";

const ORIGEN = "https://facturin.test";
const ARCHIVOS = ["/inicio", "/inicio.txt", "/historial/detalle", "/historial/detalle.txt", "/_next/static/chunks/abc.js"];

interface Peticion {
  method: string;
  url: string;
  mode: string;
}

type Manejador = (evento: any) => void;

/** Cache Storage mínimo, en memoria. */
function almacen() {
  const cajas = new Map<string, Map<string, Response>>();
  const direccion = (pedido: string | Peticion) => (typeof pedido === "string" ? pedido : pedido.url);
  const abrir = (nombre: string) => {
    if (!cajas.has(nombre)) cajas.set(nombre, new Map());
    const caja = cajas.get(nombre)!;
    return {
      put: async (pedido: string, respuesta: Response) => void caja.set(direccion(pedido), respuesta),
      match: async (pedido: string | Peticion) => caja.get(direccion(pedido))?.clone(),
    };
  };
  return {
    cajas,
    open: async (nombre: string) => abrir(nombre),
    keys: async () => [...cajas.keys()],
    delete: async (nombre: string) => cajas.delete(nombre),
    match: async (pedido: string | Peticion) => {
      for (const nombre of cajas.keys()) {
        const hallada = await abrir(nombre).match(pedido);
        if (hallada) return hallada;
      }
      return undefined;
    },
  };
}

const enLinea = async (pedido: any): Promise<Response> =>
  new Response(`red:${typeof pedido === "string" ? pedido : pedido.url}`);
const sinRed = async (): Promise<Response> => {
  throw new TypeError("Failed to fetch");
};

/** Carga la plantilla rellenada como lo haría el navegador, con la red y las cachés falsas. */
function cargar() {
  const manejadores = new Map<string, Manejador>();
  const caches = almacen();
  const red = jest.fn<Promise<Response>, [any, any?]>(enLinea);
  const reclamar = jest.fn(async () => {});
  const saltar = jest.fn();
  const codigo = readFileSync(join(__dirname, "../../pwa/sw.js"), "utf8")
    .replace("__VERSION__", "v2")
    .replace("__ARCHIVOS__", JSON.stringify(ARCHIVOS));
  runInNewContext(codigo, {
    self: {
      location: new URL(`${ORIGEN}/sw.js`),
      clients: { claim: reclamar },
      skipWaiting: saltar,
      addEventListener: (nombre: string, manejador: Manejador) => manejadores.set(nombre, manejador),
    },
    caches,
    fetch: red,
    Request,
    Response,
    URL,
    setTimeout,
    clearTimeout,
  });

  const esperar = async (nombre: "install" | "activate") => {
    let trabajo: Promise<unknown> = Promise.resolve();
    manejadores.get(nombre)!({ waitUntil: (p: Promise<unknown>) => (trabajo = p) });
    await trabajo;
  };

  /** Devuelve la respuesta del service worker, o `null` si deja pasar la petición. */
  const pedir = (ruta: string, { method = "GET", mode = "cors" } = {}): Promise<Response> | null => {
    let respuesta: Promise<Response> | null = null;
    const request: Peticion = { method, mode, url: new URL(ruta, ORIGEN).href };
    manejadores.get("fetch")!({ request, respondWith: (p: Promise<Response>) => (respuesta = p) });
    return respuesta;
  };

  return { caches, red, reclamar, saltar, pedir, instalar: () => esperar("install"), activar: () => esperar("activate") };
}

/** Un service worker ya instalado, con la red lista para cada caso. */
async function instalado() {
  const sw = cargar();
  await sw.instalar();
  sw.red.mockClear();
  return sw;
}

describe("instalación y activación", () => {
  it("guarda todos los archivos saltándose la caché del navegador", async () => {
    const sw = cargar();
    await sw.instalar();
    expect([...sw.caches.cajas.get("facturin-v2")!.keys()].sort()).toEqual(ARCHIVOS.map((r) => ORIGEN + r).sort());
    for (const llamada of sw.red.mock.calls) expect(llamada[1]).toMatchObject({ cache: "reload" });
  });

  it("falla y no deja caché incompleta si un archivo responde 404", async () => {
    const sw = cargar();
    sw.red.mockImplementation(async (pedido) =>
      String(pedido).endsWith(".js") ? new Response("no está", { status: 404 }) : new Response("bien"),
    );
    await expect(sw.instalar()).rejects.toThrow("/_next/static/chunks/abc.js");
    expect(sw.caches.cajas.has("facturin-v2")).toBe(false);
  });

  it("falla si la respuesta viene redirigida, como en un portal cautivo", async () => {
    const sw = cargar();
    sw.red.mockImplementation(async () => {
      const respuesta = new Response("portal");
      Object.defineProperty(respuesta, "redirected", { value: true });
      return respuesta;
    });
    await expect(sw.instalar()).rejects.toThrow();
    expect(sw.caches.cajas.has("facturin-v2")).toBe(false);
  });

  it("al activarse borra las versiones anteriores y respeta las cachés ajenas", async () => {
    const sw = await instalado();
    await sw.caches.open("facturin-v1");
    await sw.caches.open("otra-cosa");
    await sw.activar();
    expect((await sw.caches.keys()).sort()).toEqual(["facturin-v2", "otra-cosa"]);
    expect(sw.reclamar).toHaveBeenCalled();
  });

  it("nunca se salta la espera: la versión nueva entra al volver a abrir", async () => {
    const sw = cargar();
    await sw.instalar();
    await sw.activar();
    expect(sw.saltar).not.toHaveBeenCalled();
  });
});

describe("qué intercepta", () => {
  it.each([
    ["un envío", "/inicio", { method: "POST" }],
    ["otro dominio", "https://firebasevertexai.googleapis.com/v1/x", {}],
    ["otro dominio al navegar", "https://www.google.com/recaptcha", { mode: "navigate" }],
    ["una ruta propia que no guarda", "/otra.json", {}],
  ])("deja pasar %s", async (_caso, ruta, opciones) => {
    const sw = await instalado();
    expect(sw.pedir(ruta, opciones)).toBeNull();
  });
});

describe("archivos estáticos", () => {
  it("responde con la copia sin tocar la red", async () => {
    const sw = await instalado();
    const respuesta = await sw.pedir("/_next/static/chunks/abc.js")!;
    expect(await respuesta.text()).toBe(`red:${ORIGEN}/_next/static/chunks/abc.js`);
    expect(sw.red).not.toHaveBeenCalled();
  });

  it("usa la red si no tiene la copia", async () => {
    const sw = await instalado();
    const respuesta = await sw.pedir("/_next/static/chunks/nuevo.js")!;
    expect(await respuesta.text()).toBe(`red:${ORIGEN}/_next/static/chunks/nuevo.js`);
    expect(sw.red).toHaveBeenCalledTimes(1);
  });
});

describe("pantallas y archivos .txt", () => {
  it("con conexión usa la red, revalidando", async () => {
    const sw = await instalado();
    sw.red.mockImplementation(async () => new Response("recién publicado"));
    const respuesta = await sw.pedir("/inicio.txt?_rsc=abc")!;
    expect(await respuesta.text()).toBe("recién publicado");
    expect(sw.red.mock.calls[0][1]).toMatchObject({ cache: "no-cache" });
  });

  it("al navegar pide a la red sin seguir redirecciones", async () => {
    const sw = await instalado();
    await sw.pedir("/inicio", { mode: "navigate" });
    expect(sw.red.mock.calls[0]).toEqual([`${ORIGEN}/inicio`, expect.objectContaining({ cache: "no-cache", redirect: "manual" })]);
  });

  it.each([
    ["la pantalla de detalle", "/historial/detalle?id=a%201", "navigate", "/historial/detalle"],
    ["su archivo .txt", "/historial/detalle.txt?id=a1&_rsc=zz", "cors", "/historial/detalle.txt"],
    ["una pantalla con barra final", "/inicio/", "navigate", "/inicio"],
  ])("sin conexión entrega %s desde la copia, sin URL propia", async (_caso, ruta, mode, guardada) => {
    const sw = await instalado();
    sw.red.mockImplementation(sinRed);
    const respuesta = await sw.pedir(ruta, { mode })!;
    expect(await respuesta.text()).toBe(`red:${ORIGEN}${guardada}`);
    // Sin URL propia, el navegador le pone la pedida y no se pierden `?id=` ni `?_rsc=`.
    expect(respuesta.url).toBe("");
    expect(respuesta.status).toBe(200);
  });

  it("sin conexión responde las consultas HEAD del enrutador, sin cuerpo", async () => {
    const sw = await instalado();
    sw.red.mockImplementation(sinRed);
    const respuesta = await sw.pedir("/inicio", { method: "HEAD" })!;
    expect(respuesta.status).toBe(200);
    expect(await respuesta.text()).toBe("");
  });

  it("sin conexión, una página que no guarda lleva a Escanear", async () => {
    const sw = await instalado();
    sw.red.mockImplementation(sinRed);
    const respuesta = await sw.pedir("/", { mode: "navigate" })!;
    expect(respuesta.status).toBe(302);
    expect(respuesta.headers.get("location")).toBe(`${ORIGEN}/inicio`);
  });

  it("con conexión, una página que no guarda llega tal cual", async () => {
    const sw = await instalado();
    const respuesta = await sw.pedir("/", { mode: "navigate" })!;
    expect(await respuesta.text()).toBe(`red:${ORIGEN}/`);
  });
});

describe("señal mala", () => {
  afterEach(() => jest.useRealTimers());

  it("si la red no responde, a los 4 s entrega la copia", async () => {
    // El service worker recibe `setTimeout` al cargarse: el reloj falso va antes. Se dejan reales
    // las colas que usa `Response` para leer el cuerpo.
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    const sw = await instalado();
    sw.red.mockImplementation(() => new Promise<Response>(() => {}));
    let texto: string | undefined;
    const lista = sw.pedir("/inicio", { mode: "navigate" })!.then(async (r) => void (texto = await r.text()));
    await jest.advanceTimersByTimeAsync(3999);
    expect(texto).toBeUndefined();
    await jest.advanceTimersByTimeAsync(1);
    await lista;
    expect(texto).toBe(`red:${ORIGEN}/inicio`);
  });
});

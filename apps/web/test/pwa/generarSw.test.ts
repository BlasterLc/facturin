import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const { listarArchivos, generarServiceWorker } = require("../../scripts/generar-sw");

const PLANTILLA = 'const VERSION = "__VERSION__";\nconst ARCHIVOS = __ARCHIVOS__;\n';

// La forma de `out/` tras `next build` con exportación estática.
const SALIDA = [
  "index.html",
  "index.txt",
  "__next._tree.txt",
  "404.html",
  "_not-found.html",
  "_not-found.txt",
  "_not-found/__next._tree.txt",
  "inicio.html",
  "inicio.txt",
  "inicio/__next._tree.txt",
  "inicio/__next.!KGFwcCk.inicio.__PAGE__.txt",
  "historial.html",
  "historial.txt",
  "historial/__next._tree.txt",
  "historial/detalle.html",
  "historial/detalle.txt",
  "historial/detalle/__next._tree.txt",
  "pagos.html",
  "pagos.txt",
  "pagos/__next._full.txt",
  "manifest.webmanifest",
  "icons/icono-192.png",
  "_next/static/chunks/abc.js",
  "_next/static/media/letra.woff2",
  "sw.js",
];

let carpeta: string;

function escribir(relativa: string, contenido = relativa) {
  mkdirSync(dirname(join(carpeta, relativa)), { recursive: true });
  writeFileSync(join(carpeta, relativa), contenido);
}

beforeEach(() => {
  carpeta = mkdtempSync(join(tmpdir(), "facturin-out-"));
  SALIDA.forEach((relativa) => escribir(relativa));
});

afterEach(() => rmSync(carpeta, { recursive: true, force: true }));

const rutas = (): string[] => listarArchivos(carpeta).map((a: { ruta: string }) => a.ruta);

describe("lista de archivos del service worker", () => {
  it("guarda las pantallas en su ruta limpia, sus .txt, los estáticos, el manifiesto y los íconos", () => {
    expect(rutas().sort()).toEqual(
      [
        "/inicio",
        "/inicio.txt",
        "/inicio/__next._tree.txt",
        "/inicio/__next.!KGFwcCk.inicio.__PAGE__.txt",
        "/historial",
        "/historial.txt",
        "/historial/__next._tree.txt",
        "/historial/detalle",
        "/historial/detalle.txt",
        "/historial/detalle/__next._tree.txt",
        "/pagos",
        "/pagos.txt",
        "/pagos/__next._full.txt",
        "/manifest.webmanifest",
        "/icons/icono-192.png",
        "/_next/static/chunks/abc.js",
        "/_next/static/media/letra.woff2",
      ].sort(),
    );
  });

  it("deja fuera los archivos ocultos, que Hosting no publica y harían fallar la instalación", () => {
    escribir("icons/.DS_Store");
    escribir("_next/static/.oculta/x.js");
    expect(rutas().filter((r) => r.includes("/."))).toEqual([]);
  });

  it("falla si falta una pantalla", () => {
    rmSync(join(carpeta, "pagos.html"));
    expect(() => listarArchivos(carpeta)).toThrow("pagos");
  });
});

describe("generación de sw.js", () => {
  it("escribe sw.js con la versión y la lista, sin marcadores", () => {
    const { version, rutas: guardadas } = generarServiceWorker(carpeta, PLANTILLA);
    const sw = readFileSync(join(carpeta, "sw.js"), "utf8");
    expect(sw).not.toContain("__VERSION__");
    expect(sw).not.toContain("__ARCHIVOS__");
    expect(sw).toContain(`const VERSION = "${version}";`);
    expect(sw).toContain(JSON.stringify(guardadas));
    expect(guardadas).toContain("/inicio");
  });

  it("la versión se mantiene si nada cambia", () => {
    expect(generarServiceWorker(carpeta, PLANTILLA).version).toBe(generarServiceWorker(carpeta, PLANTILLA).version);
  });

  it("la versión cambia si cambia el contenido de un archivo", () => {
    const antes = generarServiceWorker(carpeta, PLANTILLA).version;
    escribir("pagos.html", "otro texto");
    expect(generarServiceWorker(carpeta, PLANTILLA).version).not.toBe(antes);
  });

  it("la versión cambia si cambia la plantilla", () => {
    const antes = generarServiceWorker(carpeta, PLANTILLA).version;
    expect(generarServiceWorker(carpeta, `${PLANTILLA}// otra`).version).not.toBe(antes);
  });
});

describe("publicación", () => {
  const leer = (ruta: string) => JSON.parse(readFileSync(join(__dirname, ruta), "utf8"));

  it("la compilación genera sw.js", () => {
    expect(leer("../../package.json").scripts.build).toBe("next build && node scripts/generar-sw.js");
  });

  it("Hosting sirve sw.js sin caché", () => {
    expect(leer("../../../../firebase.json").hosting.headers).toContainEqual({
      source: "/sw.js",
      headers: [{ key: "Cache-Control", value: "no-cache" }],
    });
  });
});

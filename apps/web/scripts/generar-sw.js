// Escribe `out/sw.js` a partir de `pwa/sw.js`, con la lista de archivos y una versión que cambia
// cuando cambia cualquiera de ellos. Corre después de `next build`.
const { createHash } = require("node:crypto");
const { readdirSync, readFileSync, writeFileSync } = require("node:fs");
const { join, relative, sep } = require("node:path");

/** Las pantallas de la app. La portada y las páginas de error no se guardan. */
const PANTALLAS = ["inicio", "historial", "historial/detalle", "pagos"];
const SUELTOS = ["manifest.webmanifest"];
const CARPETAS = ["_next/static/", "icons/"];

function recorrer(carpeta, base = carpeta) {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(carpeta, entrada.name);
    return entrada.isDirectory() ? recorrer(ruta, base) : [relative(base, ruta).split(sep).join("/")];
  });
}

/** La ruta pública con que se pide el archivo, o `null` si no se guarda. */
function rutaPublica(archivo) {
  // Hosting no publica los ocultos (`**/.*` en firebase.json): pedirlos daría 404.
  if (archivo.split("/").some((parte) => parte.startsWith("."))) return null;
  const pantalla = PANTALLAS.find((p) => archivo === `${p}.html`);
  if (pantalla) return `/${pantalla}`;
  const esDatoDePantalla =
    archivo.endsWith(".txt") && PANTALLAS.some((p) => archivo === `${p}.txt` || archivo.startsWith(`${p}/`));
  const seGuarda = esDatoDePantalla || SUELTOS.includes(archivo) || CARPETAS.some((c) => archivo.startsWith(c));
  return seGuarda ? `/${archivo}` : null;
}

/**
 * @param {string} carpeta La salida de `next build`.
 * @returns {Array<{ ruta: string, archivo: string }>} Ordenada por ruta.
 */
function listarArchivos(carpeta) {
  const lista = recorrer(carpeta)
    .map((archivo) => ({ ruta: rutaPublica(archivo), archivo }))
    .filter((a) => a.ruta !== null)
    .sort((a, b) => (a.ruta < b.ruta ? -1 : 1));
  const faltan = PANTALLAS.filter((p) => !lista.some((a) => a.ruta === `/${p}`));
  if (faltan.length > 0) throw new Error(`Faltan pantallas en la compilación: ${faltan.join(", ")}`);
  return lista;
}

/**
 * @param {string} carpeta La salida de `next build`; ahí queda `sw.js`.
 * @param {string} plantilla El contenido de `pwa/sw.js`.
 */
function generarServiceWorker(carpeta, plantilla) {
  const lista = listarArchivos(carpeta);
  const huella = createHash("sha256").update(plantilla);
  for (const { ruta, archivo } of lista) huella.update(ruta).update(readFileSync(join(carpeta, archivo)));
  const version = huella.digest("hex").slice(0, 12);
  const rutas = lista.map((a) => a.ruta);
  // Con funciones, `replace` no interpreta los `$` que pudiera traer un nombre de archivo.
  const codigo = plantilla.replace("__VERSION__", () => version).replace("__ARCHIVOS__", () => JSON.stringify(rutas));
  writeFileSync(join(carpeta, "sw.js"), codigo);
  return { version, rutas };
}

module.exports = { listarArchivos, generarServiceWorker };

if (require.main === module) {
  const web = join(__dirname, "..");
  const { version, rutas } = generarServiceWorker(join(web, "out"), readFileSync(join(web, "pwa/sw.js"), "utf8"));
  console.log(`sw.js: versión ${version}, ${rutas.length} archivos para abrir sin conexión`);
}

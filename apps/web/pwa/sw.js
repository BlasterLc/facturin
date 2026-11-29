// Service worker de Facturín. Es una plantilla: `scripts/generar-sw.js` escribe `out/sw.js`
// después de cada compilación, con la versión y la lista de archivos.
//
// Cada versión guarda su propia copia completa al instalarse y no la modifica después, así las
// pantallas guardadas y sus archivos siempre son de la misma compilación. No se salta la espera
// ni recarga la página: la versión nueva entra al volver a abrir la app.

const VERSION = "__VERSION__";
const ARCHIVOS = __ARCHIVOS__;

const PREFIJO = "facturin-";
const CACHE = PREFIJO + VERSION;
const ESPERA_RED_MS = 4000;
const PANTALLA_INICIAL = "/inicio";

const direccion = (ruta) => new URL(ruta, self.location.origin).href;
const GUARDADOS = new Set(ARCHIVOS.map((ruta) => new URL(ruta, self.location.origin).pathname));

self.addEventListener("install", (evento) => evento.waitUntil(guardarTodo()));

self.addEventListener("activate", (evento) =>
  evento.waitUntil(borrarVersionesAnteriores().then(() => self.clients.claim())),
);

self.addEventListener("fetch", (evento) => {
  const respuesta = responder(evento.request);
  if (respuesta) evento.respondWith(respuesta);
});

async function guardarTodo() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(
      ARCHIVOS.map(async (ruta) => {
        const respuesta = await fetch(direccion(ruta), { cache: "reload" });
        // Una redirección suele ser un portal cautivo: no se guarda como si fuera la app.
        if (!respuesta.ok || respuesta.redirected) throw new Error(`No se pudo guardar ${ruta}`);
        await cache.put(direccion(ruta), respuesta);
      }),
    );
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

async function borrarVersionesAnteriores() {
  const nombres = await caches.keys();
  await Promise.all(
    nombres.filter((n) => n.startsWith(PREFIJO) && n !== CACHE).map((n) => caches.delete(n)),
  );
}

/** La respuesta para una petición, o `null` para dejar que siga a la red sin intervenir. */
function responder(peticion) {
  if (peticion.method !== "GET" && peticion.method !== "HEAD") return null;
  const url = new URL(peticion.url);
  // Firebase, reCAPTCHA y el modelo van a otros dominios.
  if (url.origin !== self.location.origin) return null;
  if (url.pathname.startsWith("/_next/static/")) return peticion.method === "GET" ? copiaPrimero(peticion) : null;
  const ruta = url.pathname.replace(/(?<=.)\/+$/, "");
  if (peticion.mode === "navigate") return pagina(peticion, ruta);
  return GUARDADOS.has(ruta) ? redPrimero(peticion, ruta) : null;
}

/** Los archivos estáticos llevan huella en el nombre: sirve la copia de cualquier versión. */
async function copiaPrimero(peticion) {
  return (await caches.match(peticion, { ignoreVary: true })) ?? fetch(peticion);
}

/** La copia de esta versión. Ignora lo que venga después de `?`. */
async function buscarCopia(ruta, metodo) {
  if (!GUARDADOS.has(ruta)) return undefined;
  const cache = await caches.open(CACHE);
  const guardada = await cache.match(direccion(ruta), { ignoreVary: true });
  if (!guardada) return undefined;
  // Respuesta nueva, sin URL propia: así conserva la URL pedida, con su `?id=`.
  return new Response(metodo === "HEAD" ? null : guardada.body, {
    status: guardada.status,
    statusText: guardada.statusText,
    headers: guardada.headers,
  });
}

function pedirARed(peticion) {
  // `no-cache` revalida con el servidor: sin esto, la caché del navegador retrasa las versiones nuevas.
  if (peticion.mode !== "navigate") return fetch(peticion, { cache: "no-cache" });
  return fetch(peticion.url, { cache: "no-cache", credentials: "same-origin", redirect: "manual" });
}

/** La red; sin conexión, o si tarda más de la cuenta, la copia guardada. */
async function redPrimero(peticion, ruta) {
  const copia = await buscarCopia(ruta, peticion.method);
  const red = pedirARed(peticion);
  if (!copia) return red;
  let reloj;
  const limite = new Promise((resolver) => {
    reloj = setTimeout(() => resolver(copia), ESPERA_RED_MS);
  });
  return Promise.race([red.catch(() => copia), limite]).finally(() => clearTimeout(reloj));
}

async function pagina(peticion, ruta) {
  try {
    return await redPrimero(peticion, ruta);
  } catch (error) {
    // Sin conexión y sin copia (la portada, por ejemplo): a Escanear en vez de la página de error.
    if (ruta !== PANTALLA_INICIAL && GUARDADOS.has(PANTALLA_INICIAL)) {
      return Response.redirect(direccion(PANTALLA_INICIAL), 302);
    }
    throw error;
  }
}

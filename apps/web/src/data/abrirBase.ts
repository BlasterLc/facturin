import { ErrorAlmacenamiento } from "@facturin/core";

export const VERSION_BASE = 2;
export const ALMACEN_DOCUMENTOS = "documentos";
export const ALMACEN_PRECIOS = "precios";
export const ALMACEN_AJUSTES = "ajustes";

const MENSAJE_ACCESO = "No se pudo acceder al almacenamiento del navegador.";
const MENSAJE_OPERACION = "No se pudo completar la operación en el almacenamiento del navegador.";

export function envolver(error: unknown, mensaje: string): ErrorAlmacenamiento {
  return error instanceof ErrorAlmacenamiento ? error : new ErrorAlmacenamiento(mensaje, { cause: error });
}

export function pedir<T>(peticion: IDBRequest<T>): Promise<T> {
  return new Promise((resolver, rechazar) => {
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
}

function abrir(nombreBd: string): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    try {
      if (typeof indexedDB === "undefined" || !indexedDB) throw new Error("indexedDB no disponible");
      const peticion = indexedDB.open(nombreBd, VERSION_BASE);
      // Cada almacén se crea solo si falta: una base en versión 1 conserva sus documentos.
      peticion.onupgradeneeded = () => {
        const db = peticion.result;
        if (!db.objectStoreNames.contains(ALMACEN_DOCUMENTOS)) {
          const almacen = db.createObjectStore(ALMACEN_DOCUMENTOS, { keyPath: "id" });
          almacen.createIndex("creadoEn", "creadoEn");
          almacen.createIndex("orden", "orden");
        }
        if (!db.objectStoreNames.contains(ALMACEN_PRECIOS)) db.createObjectStore(ALMACEN_PRECIOS, { keyPath: "clave" });
        if (!db.objectStoreNames.contains(ALMACEN_AJUSTES)) db.createObjectStore(ALMACEN_AJUSTES, { keyPath: "nombre" });
      };
      let bloqueada = false;
      peticion.onsuccess = () => {
        // Si ya se rechazó por bloqueo, nadie usará esta conexión: se cierra para no retener la base.
        if (bloqueada) peticion.result.close();
        else resolver(peticion.result);
      };
      peticion.onerror = () => rechazar(envolver(peticion.error, MENSAJE_ACCESO));
      peticion.onblocked = () => {
        bloqueada = true;
        rechazar(envolver(new Error("apertura bloqueada"), MENSAJE_ACCESO));
      };
    } catch (e) {
      rechazar(envolver(e, MENSAJE_ACCESO));
    }
  });
}

/** Devuelve una función que abre la base una sola vez y la reabre si el navegador la cierra. */
export function crearConexion(nombreBd: string): () => Promise<IDBDatabase> {
  let conexion: Promise<IDBDatabase> | null = null;
  return function bd() {
    if (!conexion) {
      const abriendo: Promise<IDBDatabase> = abrir(nombreBd).then((db) => {
        const olvidar = () => {
          if (conexion === abriendo) conexion = null;
        };
        // El navegador cerró la conexión (p. ej. se borraron los datos del sitio): la próxima llamada reabre.
        db.onclose = olvidar;
        // Otra pestaña quiere borrar o actualizar la base: se cierra para no bloquearla y se reabre después.
        db.onversionchange = () => {
          db.close();
          olvidar();
        };
        return db;
      });
      conexion = abriendo;
      abriendo.catch(() => {
        if (conexion === abriendo) conexion = null;
      });
    }
    return conexion;
  };
}

export async function ejecutarTransaccion<T>(
  bd: () => Promise<IDBDatabase>,
  almacen: string,
  modo: IDBTransactionMode,
  operacion: (almacen: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const db = await bd();
  try {
    const tx = db.transaction(almacen, modo);
    const terminada = new Promise<void>((resolver, rechazar) => {
      tx.oncomplete = () => resolver();
      tx.onerror = () => rechazar(tx.error);
      tx.onabort = () => rechazar(tx.error ?? new Error("transacción abortada"));
    });
    terminada.catch(() => undefined);
    const resultado = await operacion(tx.objectStore(almacen));
    await terminada;
    return resultado;
  } catch (e) {
    throw envolver(e, MENSAJE_OPERACION);
  }
}

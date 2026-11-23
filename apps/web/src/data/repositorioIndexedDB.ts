import { ErrorAlmacenamiento } from "@facturin/core";
import type {
  FiltroDocumentos,
  NuevoRegistro,
  OrigenRegistro,
  RegistroDocumento,
  RepositorioDocumentos,
} from "@facturin/core";

const ALMACEN = "documentos";
const MENSAJE_ACCESO = "No se pudo acceder al almacenamiento del navegador.";
const MENSAJE_OPERACION = "No se pudo completar la operación en el almacenamiento del navegador.";

type RegistroGuardado = Omit<RegistroDocumento, "imagen"> & {
  orden: number;
  imagen?: { tipo: string; datos: ArrayBuffer };
};

function envolver(error: unknown, mensaje: string): ErrorAlmacenamiento {
  return error instanceof ErrorAlmacenamiento ? error : new ErrorAlmacenamiento(mensaje, { cause: error });
}

function abrir(nombreBd: string): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    try {
      if (typeof indexedDB === "undefined" || !indexedDB) throw new Error("indexedDB no disponible");
      const peticion = indexedDB.open(nombreBd, 1);
      peticion.onupgradeneeded = () => {
        const almacen = peticion.result.createObjectStore(ALMACEN, { keyPath: "id" });
        almacen.createIndex("creadoEn", "creadoEn");
        almacen.createIndex("orden", "orden");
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

function pedir<T>(peticion: IDBRequest<T>): Promise<T> {
  return new Promise((resolver, rechazar) => {
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
}

async function aGuardado(registro: RegistroDocumento, orden: number): Promise<RegistroGuardado> {
  const { imagen, ...resto } = registro;
  const guardado: RegistroGuardado = { ...resto, orden };
  if (imagen) guardado.imagen = { tipo: imagen.type, datos: await imagen.arrayBuffer() };
  return guardado;
}

function aPublico(guardado: RegistroGuardado): RegistroDocumento {
  const { orden: _orden, imagen, ...resto } = guardado;
  const registro: RegistroDocumento = { ...resto };
  if (imagen) registro.imagen = new Blob([imagen.datos], { type: imagen.tipo });
  return registro;
}

function coincide(registro: RegistroGuardado, filtro: FiltroDocumentos): boolean {
  if (filtro.procedencia && registro.procedencia !== filtro.procedencia) return false;
  if (filtro.emisor) {
    const emisor = registro.documento.emisor;
    if (emisor === null || !emisor.toLowerCase().includes(filtro.emisor.toLowerCase())) return false;
  }
  if (filtro.desde || filtro.hasta) {
    const fecha = registro.documento.fecha;
    if (fecha === null) return false;
    if (filtro.desde && fecha < filtro.desde) return false;
    if (filtro.hasta && fecha > filtro.hasta) return false;
  }
  return true;
}

export function crearRepositorioIndexedDB(nombreBd = "facturin"): RepositorioDocumentos {
  let conexion: Promise<IDBDatabase> | null = null;

  function bd(): Promise<IDBDatabase> {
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
  }

  async function transaccion<T>(
    modo: IDBTransactionMode,
    operacion: (almacen: IDBObjectStore) => Promise<T>,
  ): Promise<T> {
    const db = await bd();
    try {
      const tx = db.transaction(ALMACEN, modo);
      const terminada = new Promise<void>((resolver, rechazar) => {
        tx.oncomplete = () => resolver();
        tx.onerror = () => rechazar(tx.error);
        tx.onabort = () => rechazar(tx.error ?? new Error("transacción abortada"));
      });
      terminada.catch(() => undefined);
      const resultado = await operacion(tx.objectStore(ALMACEN));
      await terminada;
      return resultado;
    } catch (e) {
      throw envolver(e, MENSAJE_OPERACION);
    }
  }

  async function todos(): Promise<RegistroGuardado[]> {
    return transaccion("readonly", (a) => pedir(a.getAll() as IDBRequest<RegistroGuardado[]>));
  }

  return {
    async guardar(registro: NuevoRegistro) {
      const completo: RegistroDocumento = {
        ...registro,
        id: crypto.randomUUID(),
        creadoEn: new Date().toISOString(),
      };
      const base = await aGuardado(completo, 0);
      return transaccion("readwrite", async (almacen) => {
        const cursor = await pedir(almacen.index("orden").openCursor(null, "prev"));
        const ultimo = cursor ? (cursor.value as RegistroGuardado).orden : 0;
        await pedir(almacen.add({ ...base, orden: ultimo + 1 }));
        return aPublico({ ...base, orden: ultimo + 1 });
      });
    },

    async obtener(id) {
      const guardado = await transaccion("readonly", (a) =>
        pedir(a.get(id) as IDBRequest<RegistroGuardado | undefined>),
      );
      return guardado ? aPublico(guardado) : null;
    },

    async listar(filtro = {}) {
      return (await todos())
        .filter((r) => coincide(r, filtro))
        .sort((a, b) => (a.creadoEn === b.creadoEn ? b.orden - a.orden : a.creadoEn < b.creadoEn ? 1 : -1))
        .map(aPublico);
    },

    async actualizar(id, cambios) {
      return transaccion("readwrite", async (almacen) => {
        const actual = await pedir(almacen.get(id) as IDBRequest<RegistroGuardado | undefined>);
        if (!actual) throw new ErrorAlmacenamiento(`No existe el registro ${id}.`);
        const nuevo: RegistroGuardado = { ...actual };
        if (cambios.documento !== undefined) nuevo.documento = cambios.documento;
        if (cambios.validacion !== undefined) nuevo.validacion = cambios.validacion;
        if (cambios.editadoPorUsuario !== undefined) nuevo.editadoPorUsuario = cambios.editadoPorUsuario;
        await pedir(almacen.put(nuevo));
        return aPublico(nuevo);
      });
    },

    async eliminar(id) {
      await transaccion("readwrite", (a) => pedir(a.delete(id)));
    },

    async contarPorProcedencia() {
      const cuentas: Record<OrigenRegistro, number> = { dispositivo: 0, nube: 0, manual: 0 };
      for (const r of await todos()) cuentas[r.procedencia] += 1;
      return cuentas;
    },
  };
}

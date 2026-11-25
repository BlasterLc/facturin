import { ErrorAlmacenamiento } from "@facturin/core";
import { crearConexion, ejecutarTransaccion, pedir } from "./abrirBase";
import type {
  FiltroDocumentos,
  NuevoRegistro,
  OrigenRegistro,
  RegistroDocumento,
  RepositorioDocumentos,
} from "@facturin/core";

const ALMACEN = "documentos";
type RegistroGuardado = Omit<RegistroDocumento, "imagen"> & {
  orden: number;
  imagen?: { tipo: string; datos: ArrayBuffer };
};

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
  const bd = crearConexion(nombreBd);
  const transaccion = <T>(modo: IDBTransactionMode, operacion: (almacen: IDBObjectStore) => Promise<T>) =>
    ejecutarTransaccion(bd, ALMACEN, modo, operacion);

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
        if (cambios.recepcion !== undefined) nuevo.recepcion = cambios.recepcion;
        if (cambios.pago !== undefined) nuevo.pago = cambios.pago;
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

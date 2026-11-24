import type { PrecioVenta, RepositorioPrecios } from "@facturin/core";
import { ALMACEN_AJUSTES, ALMACEN_PRECIOS, crearConexion, ejecutarTransaccion, pedir } from "./abrirBase";

const AJUSTE_MARGEN = "margenObjetivo";

export function crearRepositorioPrecios(nombreBd = "facturin"): RepositorioPrecios {
  const bd = crearConexion(nombreBd);

  return {
    async obtenerPrecio(clave) {
      const encontrado = await ejecutarTransaccion(bd, ALMACEN_PRECIOS, "readonly", (a) => pedir(a.get(clave) as IDBRequest<PrecioVenta | undefined>));
      return encontrado ?? null;
    },

    async guardarPrecio(clave, precioVenta) {
      if (!Number.isInteger(precioVenta) || precioVenta <= 0) throw new Error("El precio de venta debe ser un entero positivo.");
      const registro: PrecioVenta = { clave, precioVenta, actualizadoEn: new Date().toISOString() };
      await ejecutarTransaccion(bd, ALMACEN_PRECIOS, "readwrite", (a) => pedir(a.put(registro)));
      return registro;
    },

    listarPrecios() {
      return ejecutarTransaccion(bd, ALMACEN_PRECIOS, "readonly", (a) => pedir(a.getAll() as IDBRequest<PrecioVenta[]>));
    },

    async obtenerMargenObjetivo() {
      const ajuste = await ejecutarTransaccion(bd, ALMACEN_AJUSTES, "readonly", (a) =>
        pedir(a.get(AJUSTE_MARGEN) as IDBRequest<{ nombre: string; valor: number } | undefined>),
      );
      return ajuste?.valor ?? null;
    },

    async fijarMargenObjetivo(pct) {
      if (!Number.isFinite(pct) || pct < 0 || pct > 95) throw new Error("El margen objetivo debe estar entre 0 y 95.");
      await ejecutarTransaccion(bd, ALMACEN_AJUSTES, "readwrite", (a) => pedir(a.put({ nombre: AJUSTE_MARGEN, valor: pct })));
    },
  };
}

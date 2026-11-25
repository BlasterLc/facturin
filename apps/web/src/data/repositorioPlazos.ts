import type { RepositorioPlazos } from "@facturin/core";
import { ALMACEN_AJUSTES, crearConexion, ejecutarTransaccion, pedir } from "./abrirBase";

const nombreAjuste = (rutEmisor: string) => `plazo:${rutEmisor.trim()}`;

export function crearRepositorioPlazos(nombreBd = "facturin"): RepositorioPlazos {
  const bd = crearConexion(nombreBd);

  return {
    async obtenerPlazo(rutEmisor) {
      const ajuste = await ejecutarTransaccion(bd, ALMACEN_AJUSTES, "readonly", (a) =>
        pedir(a.get(nombreAjuste(rutEmisor)) as IDBRequest<{ nombre: string; valor: number } | undefined>),
      );
      return ajuste?.valor ?? null;
    },

    async guardarPlazo(rutEmisor, plazoDias) {
      if (!rutEmisor.trim()) throw new Error("Falta el RUT del proveedor.");
      if (!Number.isInteger(plazoDias) || plazoDias < 0 || plazoDias > 365) {
        throw new Error("El plazo debe ser un número de días entre 0 y 365.");
      }
      await ejecutarTransaccion(bd, ALMACEN_AJUSTES, "readwrite", (a) =>
        pedir(a.put({ nombre: nombreAjuste(rutEmisor), valor: plazoDias })),
      );
    },
  };
}

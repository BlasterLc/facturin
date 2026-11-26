import type { ItemDocumento, NuevoRegistro, RegistroDocumento } from "@facturin/core";
import { crearRepositorioIndexedDB } from "../../src/data/repositorioIndexedDB";
import { crearRepositorioPlazos } from "../../src/data/repositorioPlazos";
import { crearRepositorioPrecios } from "../../src/data/repositorioPrecios";

export function item(cambios: Partial<ItemDocumento> = {}): ItemDocumento {
  return {
    codigo: "100",
    descripcion: "Bebida 1,5 L",
    cantidad: 10,
    precioUnitario: 1000,
    subtotal: 10000,
    descuento: null,
    flete: null,
    netoLinea: 10000,
    impuestoEspecifico: null,
    ...cambios,
  };
}

export function nuevo(
  documento: Partial<RegistroDocumento["documento"]> = {},
  extras: Partial<NuevoRegistro> = {},
): NuevoRegistro {
  return {
    documento: {
      tipoDocumento: "factura",
      emisor: "Distribuidora Ficticia SpA",
      rutEmisor: "11111111-1",
      receptor: null,
      folio: "100",
      fecha: "2026-11-01",
      items: [item()],
      neto: 10000,
      exento: null,
      depositoEnvases: null,
      iva: 1900,
      impuestosAdicionales: [],
      total: 11900,
      categoria: "alimentacion",
      ...documento,
    },
    validacion: { ok: true, errores: [], advertencias: [], sugerencias: [] },
    procedencia: "dispositivo",
    editadoPorUsuario: false,
    ...extras,
  };
}

let contador = 0;

export function almacenes() {
  const nombre = `logica-${++contador}-${Math.random()}`;
  return {
    repositorio: crearRepositorioIndexedDB(nombre),
    precios: crearRepositorioPrecios(nombre),
    plazos: crearRepositorioPlazos(nombre),
  };
}

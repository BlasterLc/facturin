import {
  crearControladorFlujo,
  type ControladorFlujo,
  type RepositorioDocumentos,
  type RepositorioPlazos,
  type RepositorioPrecios
} from "@facturin/core";
import { crearProveedorFirebase } from "@facturin/core/firebase";
import { crearRepositorioIndexedDB } from "../data/repositorioIndexedDB";
import { crearRepositorioPlazos } from "../data/repositorioPlazos";
import { crearRepositorioPrecios } from "../data/repositorioPrecios";
import { cargarConfigRemota, configRemotaActual } from "./configRemota";
import { inicializarFirebase } from "./firebase";

interface Instancia {
  controlador: ControladorFlujo;
  repositorio: RepositorioDocumentos;
  precios: RepositorioPrecios;
}

let repositorio: RepositorioDocumentos | undefined;
let precios: RepositorioPrecios | undefined;
let plazos: RepositorioPlazos | undefined;
let instancia: Instancia | undefined;

/**
 * El historial en IndexedDB, compartido con el controlador. No necesita Firebase, así que
 * el historial y el detalle funcionan aunque falte la configuración de la lectura.
 */
export function obtenerRepositorio(): RepositorioDocumentos {
  repositorio ??= crearRepositorioIndexedDB();
  return repositorio;
}

/** El libro de precios de venta y el margen objetivo. No necesita Firebase. */
export function obtenerPrecios(): RepositorioPrecios {
  precios ??= crearRepositorioPrecios();
  return precios;
}

/** El plazo de pago recordado por proveedor. No necesita Firebase. */
export function obtenerPlazos(): RepositorioPlazos {
  plazos ??= crearRepositorioPlazos();
  return plazos;
}

/**
 * Crea una sola vez el controlador del flujo con el proveedor de Firebase y el historial
 * en IndexedDB. Debe llamarse desde código de cliente (un efecto o un manejador de eventos).
 */
export function obtenerControlador(): Instancia {
  if (instancia) return instancia;
  const repo = obtenerRepositorio();
  const controlador = crearControladorFlujo({
    proveedor: crearProveedorFirebase(inicializarFirebase().ai, { modeloNube: () => configRemotaActual().modeloNube }),
    repositorio: repo
  });
  instancia = { controlador, repositorio: repo, precios: obtenerPrecios() };
  // Se pide al abrir la app, sin esperarla; nunca rechaza.
  void cargarConfigRemota();
  return instancia;
}

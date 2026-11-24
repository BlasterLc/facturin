import {
  crearControladorFlujo,
  type ControladorFlujo,
  type RepositorioDocumentos,
  type RepositorioPrecios
} from "@facturin/core";
import { crearProveedorFirebase } from "@facturin/core/firebase";
import { crearRepositorioIndexedDB } from "../data/repositorioIndexedDB";
import { crearRepositorioPrecios } from "../data/repositorioPrecios";
import { configRemotaActual } from "./configRemota";
import { inicializarFirebase } from "./firebase";

interface Instancia {
  controlador: ControladorFlujo;
  repositorio: RepositorioDocumentos;
  precios: RepositorioPrecios;
}

let repositorio: RepositorioDocumentos | undefined;
let instancia: Instancia | undefined;

/**
 * El historial en IndexedDB, compartido con el controlador. No necesita Firebase, así que
 * el historial y el detalle funcionan aunque falte la configuración de la lectura.
 */
export function obtenerRepositorio(): RepositorioDocumentos {
  repositorio ??= crearRepositorioIndexedDB();
  return repositorio;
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
  instancia = { controlador, repositorio: repo, precios: crearRepositorioPrecios() };
  return instancia;
}

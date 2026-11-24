import { crearControladorFlujo, type ControladorFlujo, type RepositorioDocumentos } from "@facturin/core";
import { crearProveedorFirebase } from "@facturin/core/firebase";
import { crearRepositorioIndexedDB } from "../data/repositorioIndexedDB";
import { inicializarFirebase } from "./firebase";

let repositorio: RepositorioDocumentos | undefined;
let instancia: { controlador: ControladorFlujo; repositorio: RepositorioDocumentos } | undefined;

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
export function obtenerControlador(): { controlador: ControladorFlujo; repositorio: RepositorioDocumentos } {
  if (instancia) return instancia;
  const repo = obtenerRepositorio();
  const controlador = crearControladorFlujo({
    proveedor: crearProveedorFirebase(inicializarFirebase().ai),
    repositorio: repo
  });
  instancia = { controlador, repositorio: repo };
  return instancia;
}

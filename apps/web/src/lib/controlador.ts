import { crearControladorFlujo, type ControladorFlujo, type RepositorioDocumentos } from "@facturin/core";
import { crearProveedorFirebase } from "@facturin/core/firebase";
import { crearRepositorioIndexedDB } from "../data/repositorioIndexedDB";
import { inicializarFirebase } from "./firebase";

let instancia: { controlador: ControladorFlujo; repositorio: RepositorioDocumentos } | undefined;

/**
 * Crea una sola vez el controlador del flujo con el proveedor de Firebase y el historial
 * en IndexedDB. Debe llamarse desde código de cliente (un efecto o un manejador de eventos).
 */
export function obtenerControlador(): { controlador: ControladorFlujo; repositorio: RepositorioDocumentos } {
  if (instancia) return instancia;
  const repositorio = crearRepositorioIndexedDB();
  const controlador = crearControladorFlujo({
    proveedor: crearProveedorFirebase(inicializarFirebase().ai),
    repositorio
  });
  instancia = { controlador, repositorio };
  return instancia;
}

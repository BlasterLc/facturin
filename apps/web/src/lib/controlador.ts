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

let instancia: Instancia | undefined;

/**
 * Crea una sola vez el controlador del flujo con el proveedor de Firebase y el historial
 * en IndexedDB. Debe llamarse desde código de cliente (un efecto o un manejador de eventos).
 */
export function obtenerControlador(): Instancia {
  if (instancia) return instancia;
  const repositorio = crearRepositorioIndexedDB();
  const controlador = crearControladorFlujo({
    proveedor: crearProveedorFirebase(inicializarFirebase().ai, { modeloNube: () => configRemotaActual().modeloNube }),
    repositorio
  });
  instancia = { controlador, repositorio, precios: crearRepositorioPrecios() };
  return instancia;
}

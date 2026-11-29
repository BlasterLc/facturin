export type ClaveEjemplo = "factura1" | "factura2" | "boleta";

export interface Ejemplo {
  clave: ClaveEjemplo;
  ruta: string;
}

/** Documentos ficticios para probar la app sin tener una factura a mano. */
export const EJEMPLOS: readonly Ejemplo[] = [
  { clave: "factura1", ruta: "/ejemplos/factura-1.png" },
  { clave: "factura2", ruta: "/ejemplos/factura-2.png" },
  { clave: "boleta", ruta: "/ejemplos/boleta-detalle.png" },
];

/** El ejemplo como archivo, para leerlo igual que una foto propia. */
export async function cargarEjemplo(
  ejemplo: Ejemplo,
  pedir: (ruta: string) => Promise<Response> = (ruta) => fetch(ruta),
): Promise<File> {
  const respuesta = await pedir(ejemplo.ruta);
  if (!respuesta.ok) throw new Error(`No se pudo descargar el ejemplo (${respuesta.status}).`);
  const nombre = ejemplo.ruta.slice(ejemplo.ruta.lastIndexOf("/") + 1);
  return new File([await respuesta.blob()], nombre, { type: "image/png" });
}

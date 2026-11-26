import {
  analizarCostos,
  detectarRepetida,
  type AlertaAlza,
  type ConfigCostos,
  type RegistroDocumento,
  type Repetida,
  type RepositorioDocumentos,
  type RepositorioPrecios,
} from "@facturin/core";

export interface ResultadoGuardado {
  registro: RegistroDocumento;
  /** De mayor a menor variación. */
  alertas: AlertaAlza[];
  repetida: Repetida | null;
  /** No hay otra factura guardada del mismo emisor (sin RUT no se puede saber: `false`). */
  primeraDelProveedor: boolean;
}

/** Lo que se muestra después de guardar; `null` si el documento no existe. */
export async function cargarResultadoGuardado(
  id: string,
  { repositorio, precios, config }: { repositorio: RepositorioDocumentos; precios: RepositorioPrecios; config: ConfigCostos },
): Promise<ResultadoGuardado | null> {
  const registro = await repositorio.obtener(id);
  if (!registro) return null;
  const [historial, lista, margenFijado] = await Promise.all([
    repositorio.listar(),
    precios.listarPrecios(),
    precios.obtenerMargenObjetivo(),
  ]);
  const preciosVenta = Object.fromEntries(lista.map((p) => [p.clave, p.precioVenta]));
  return {
    registro,
    alertas: analizarCostos(registro.documento, historial, preciosVenta, {
      umbralAlzaPct: config.umbralAlzaPct,
      margenObjetivoPct: margenFijado ?? config.margenObjetivoPct,
    }),
    repetida: detectarRepetida(registro.documento, historial, { excluirId: registro.id }),
    primeraDelProveedor:
      registro.documento.rutEmisor !== null &&
      !historial.some((r) => r.id !== registro.id && r.documento.rutEmisor === registro.documento.rutEmisor),
  };
}

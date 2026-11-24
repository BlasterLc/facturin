import type { DocumentoExtraido, RegistroDocumento } from "../tipos";
import { margenPct, sugerirPrecioVenta } from "./margen";
import { claveProducto, costoUnitario } from "./producto";

export interface ConfigCostos {
  umbralAlzaPct: number;
  margenObjetivoPct: number;
}

export const CONFIG_COSTOS_POR_DEFECTO: ConfigCostos = { umbralAlzaPct: 3, margenObjetivoPct: 25 };

export interface AlertaAlza {
  tipo: "alza";
  clave: string;
  descripcion: string;
  costoAnterior: number;
  costoNuevo: number;
  diferencia: number;
  variacionPct: number;
  documentoAnteriorId: string;
  margen: null | {
    precioVenta: number;
    margenAntes: number;
    margenAhora: number;
    precioSugerido: number | null;
  };
}

function masReciente(a: RegistroDocumento, b: RegistroDocumento): boolean {
  const fa = a.documento.fecha ?? "";
  const fb = b.documento.fecha ?? "";
  return fa !== fb ? fa > fb : a.creadoEn > b.creadoEn;
}

function costosPorClave(documento: DocumentoExtraido): Map<string, { costo: number; descripcion: string }> {
  const mapa = new Map<string, { costo: number; descripcion: string }>();
  for (const item of documento.items) {
    const clave = claveProducto(documento.rutEmisor, item);
    const costo = costoUnitario(item);
    if (clave && costo !== null && !mapa.has(clave)) mapa.set(clave, { costo, descripcion: item.descripcion });
  }
  return mapa;
}

export function analizarCostos(
  documento: DocumentoExtraido,
  historial: RegistroDocumento[],
  preciosVenta: Readonly<Record<string, number>>,
  config: ConfigCostos = CONFIG_COSTOS_POR_DEFECTO,
): AlertaAlza[] {
  const fecha = documento.fecha;
  if (!documento.rutEmisor || !fecha) return [];

  const previos = historial
    .filter((r) => r.validacion.ok && r.documento.rutEmisor === documento.rutEmisor && r.documento.fecha !== null && r.documento.fecha < fecha)
    .sort((a, b) => (masReciente(a, b) ? -1 : 1))
    .map((registro) => ({ registro, costos: costosPorClave(registro.documento) }));

  const alertas: AlertaAlza[] = [];
  for (const [clave, { costo: costoNuevo, descripcion }] of costosPorClave(documento)) {
    const previo = previos.find((p) => p.costos.has(clave));
    if (!previo) continue;
    const costoAnterior = previo.costos.get(clave)!.costo;
    const diferencia = costoNuevo - costoAnterior;
    if (diferencia <= 0) continue;
    const variacionPct = Math.round((diferencia / costoAnterior) * 1000) / 10;
    if (variacionPct < config.umbralAlzaPct) continue;

    const precioVenta = preciosVenta[clave];
    const margenAntes = precioVenta ? margenPct(costoAnterior, precioVenta) : null;
    const margenAhora = precioVenta ? margenPct(costoNuevo, precioVenta) : null;
    const margen =
      precioVenta && margenAntes !== null && margenAhora !== null
        ? {
            precioVenta,
            margenAntes,
            margenAhora,
            precioSugerido: margenAhora >= config.margenObjetivoPct ? null : sugerirPrecioVenta(costoNuevo, config.margenObjetivoPct),
          }
        : null;

    alertas.push({
      tipo: "alza", clave, descripcion, costoAnterior, costoNuevo, diferencia, variacionPct,
      documentoAnteriorId: previo.registro.id, margen,
    });
  }
  return alertas.sort((a, b) => b.variacionPct - a.variacionPct);
}

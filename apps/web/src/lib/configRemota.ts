import { CONFIG_COSTOS_POR_DEFECTO, MODELO_NUBE, type ConfigCostos } from "@facturin/core";
import { inicializarFirebase } from "./firebase";

export interface ConfiguracionRemota extends ConfigCostos {
  modeloNube: string;
}

export const CONFIG_REMOTA_POR_DEFECTO: ConfiguracionRemota = { ...CONFIG_COSTOS_POR_DEFECTO, modeloNube: MODELO_NUBE };

const ESPERA_MAXIMA_MS = 3000;
const CINCO_MINUTOS_MS = 5 * 60 * 1000;

let actual: ConfiguracionRemota = CONFIG_REMOTA_POR_DEFECTO;
let carga: Promise<ConfiguracionRemota> | undefined;

function numeroEnRango(valor: unknown, minExcl: number | null, min: number, max: number, porDefecto: number): number {
  if (typeof valor !== "number" && typeof valor !== "string") return porDefecto;
  if (typeof valor === "string" && valor.trim() === "") return porDefecto;
  const n = Number(valor);
  if (!Number.isFinite(n) || n > max || n < min) return porDefecto;
  if (minExcl !== null && n <= minExcl) return porDefecto;
  return n;
}

/** Convierte los valores crudos de Remote Config; todo lo que no sea válido cae al valor por defecto. */
export function interpretarConfigRemota(valores: {
  umbral_alza_pct?: unknown;
  margen_objetivo_pct?: unknown;
  modelo_nube?: unknown;
}): ConfiguracionRemota {
  const modelo = typeof valores.modelo_nube === "string" ? valores.modelo_nube.trim() : "";
  return {
    umbralAlzaPct: numeroEnRango(valores.umbral_alza_pct, 0, 0, 100, CONFIG_REMOTA_POR_DEFECTO.umbralAlzaPct),
    margenObjetivoPct: numeroEnRango(valores.margen_objetivo_pct, null, 1, 90, CONFIG_REMOTA_POR_DEFECTO.margenObjetivoPct),
    modeloNube: modelo || CONFIG_REMOTA_POR_DEFECTO.modeloNube,
  };
}

/** Último valor cargado, o el de por defecto si todavía no se cargó o falló. */
export function configRemotaActual(): ConfiguracionRemota {
  return actual;
}

async function traer(): Promise<ConfiguracionRemota> {
  const { getRemoteConfig, fetchAndActivate, getValue } = await import("firebase/remote-config");
  const rc = getRemoteConfig(inicializarFirebase().app);
  rc.settings.minimumFetchIntervalMillis = process.env.NODE_ENV === "production" ? CINCO_MINUTOS_MS : 0;
  rc.defaultConfig = {
    umbral_alza_pct: CONFIG_REMOTA_POR_DEFECTO.umbralAlzaPct,
    margen_objetivo_pct: CONFIG_REMOTA_POR_DEFECTO.margenObjetivoPct,
    modelo_nube: CONFIG_REMOTA_POR_DEFECTO.modeloNube,
  };
  await fetchAndActivate(rc);
  return interpretarConfigRemota({
    umbral_alza_pct: getValue(rc, "umbral_alza_pct").asString(),
    margen_objetivo_pct: getValue(rc, "margen_objetivo_pct").asString(),
    modelo_nube: getValue(rc, "modelo_nube").asString(),
  });
}

/** Carga la configuración remota una sola vez. Nunca rechaza: sin conexión o pasados 3 s usa los valores por defecto. */
export function cargarConfigRemota(): Promise<ConfiguracionRemota> {
  if (!carga) {
    const limite = new Promise<ConfiguracionRemota>((resolver) => setTimeout(() => resolver(CONFIG_REMOTA_POR_DEFECTO), ESPERA_MAXIMA_MS));
    carga = Promise.race([traer().catch(() => CONFIG_REMOTA_POR_DEFECTO), limite]).then((config) => {
      actual = config;
      return config;
    });
  }
  return carga;
}

/** Solo para tests: olvida la carga anterior. */
export function reiniciarConfigRemota(): void {
  carga = undefined;
  actual = CONFIG_REMOTA_POR_DEFECTO;
}

import { normalizarDocumento } from "./normalizarDocumento";
import { validarDocumento } from "./validar";
import type { MotivoEscalamiento, OpcionesLectura, Procedencia, ResultadoLectura } from "./tipos";

const MENSAJE_FALLO_NUBE = "No se pudo leer el documento en la nube.";
const MENSAJE_SIN_CUPO = "Se alcanzó el límite de lecturas en la nube. Escribe los datos a mano o vuelve a intentarlo más tarde.";

// Firebase AI deja el código HTTP de la respuesta en `customErrorData.status`; 429 es límite alcanzado.
function esCuotaAgotada(error: unknown): boolean {
  return (error as { customErrorData?: { status?: unknown } } | null | undefined)?.customErrorData?.status === 429;
}

export class ErrorLectura extends Error {
  readonly cuotaAgotada: boolean;

  constructor(mensaje?: string, opciones?: { cause?: unknown }) {
    const cuotaAgotada = esCuotaAgotada(opciones?.cause);
    super(mensaje ?? (cuotaAgotada ? MENSAJE_SIN_CUPO : MENSAJE_FALLO_NUBE));
    this.name = "ErrorLectura";
    this.cuotaAgotada = cuotaAgotada;
    if (opciones && "cause" in opciones) {
      Object.defineProperty(this, "cause", { value: opciones.cause, writable: true, configurable: true });
    }
  }
}

// Solo un `true` exacto cuenta como consentimiento; todo lo demás es "no".
async function consiente(opciones: OpcionesLectura, motivo: MotivoEscalamiento): Promise<boolean> {
  try {
    return (await opciones.pedirConsentimientoNube(motivo)) === true;
  } catch {
    return false;
  }
}

export async function leerDocumento(imagen: Blob, opciones: OpcionesLectura): Promise<ResultadoLectura> {
  const { proveedor, hoy, signal } = opciones;

  // Con señal se entrega tal cual; sin señal la llamada no cambia.
  const extraer = (destino: Procedencia): Promise<unknown> =>
    signal ? proveedor.extraer(imagen, destino, { signal }) : proveedor.extraer(imagen, destino);

  const resultado = (crudo: unknown, procedencia: Procedencia): Exclude<ResultadoLectura, { estado: "cancelado" }> => {
    const documento = normalizarDocumento(crudo);
    const validacion = validarDocumento(documento, { hoy });
    return { estado: validacion.ok ? "ok" : "revisar", documento, validacion, procedencia };
  };

  const enLaNube = async (): Promise<ResultadoLectura> => {
    let crudo: unknown;
    try {
      crudo = await extraer("nube");
    } catch (error) {
      throw new ErrorLectura(undefined, { cause: error });
    }
    return resultado(crudo, "nube");
  };

  if (!(await proveedor.disponibleLocal())) {
    return (await consiente(opciones, { tipo: "sin-ia-local" })) ? enLaNube() : { estado: "cancelado" };
  }

  // Solo un fallo de la extracción local cuenta como "lectura-fallida"; un error al
  // normalizar o validar es un error del propio código y se propaga tal cual.
  let crudoLocal: unknown;
  try {
    crudoLocal = await extraer("dispositivo");
  } catch {
    return (await consiente(opciones, { tipo: "lectura-fallida" })) ? enLaNube() : { estado: "cancelado" };
  }
  const local = resultado(crudoLocal, "dispositivo");
  if (local.estado === "ok") return local;

  return (await consiente(opciones, { tipo: "lectura-no-cuadra", validacion: local.validacion, documento: local.documento })) ? enLaNube() : local;
}

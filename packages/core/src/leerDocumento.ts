import { es } from "./mensajes/es";
import { normalizarDocumento } from "./normalizarDocumento";
import { validarDocumento } from "./validar";
import type { MotivoEscalamiento, OpcionesLectura, Procedencia, ResultadoLectura } from "./tipos";

// Firebase AI deja el código HTTP de la respuesta en `customErrorData.status`; 429 es límite alcanzado.
function esCuotaAgotada(error: unknown): boolean {
  return (error as { customErrorData?: { status?: unknown } } | null | undefined)?.customErrorData?.status === 429;
}

export class ErrorLectura extends Error {
  readonly cuotaAgotada: boolean;
  /** Para mostrarlo en el idioma de la pantalla con `mensajeDe`. */
  readonly codigo: "LECTURA_FALLIDA_NUBE" | "LECTURA_SIN_CUPO";

  constructor(mensaje?: string, opciones?: { cause?: unknown }) {
    const cuotaAgotada = esCuotaAgotada(opciones?.cause);
    const codigo = cuotaAgotada ? "LECTURA_SIN_CUPO" : "LECTURA_FALLIDA_NUBE";
    super(mensaje ?? es[codigo]);
    this.name = "ErrorLectura";
    this.cuotaAgotada = cuotaAgotada;
    this.codigo = codigo;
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

  if (!(await consiente(opciones, { tipo: "lectura-no-cuadra", validacion: local.validacion, documento: local.documento }))) {
    return local;
  }
  try {
    return await enLaNube();
  } catch (error) {
    // Si la nube falla, la lectura local sigue sirviendo; una cancelación no la devuelve.
    if (!(error instanceof ErrorLectura) || signal?.aborted) throw error;
    return { ...local, falloNube: error.codigo };
  }
}

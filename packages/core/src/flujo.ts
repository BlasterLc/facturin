import { es } from "./mensajes/es";
import { ErrorLectura, leerDocumento } from "./leerDocumento";
import type { RepositorioDocumentos } from "./repositorio";
import type {
  DocumentoExtraido,
  MotivoEscalamiento,
  OrigenRegistro,
  Procedencia,
  ProveedorIA,
  RegistroDocumento,
  Validacion,
} from "./tipos";
import { validarDocumento } from "./validar";

export type EstadoFlujo =
  | { fase: "inicio" }
  | { fase: "leyendo"; destino: Procedencia }
  | { fase: "consentimiento"; motivo: MotivoEscalamiento }
  | {
      fase: "revision";
      documento: DocumentoExtraido;
      validacion: Validacion;
      procedencia: OrigenRegistro;
      lectura: "ok" | "revisar" | "manual";
      /** La nube falló y se muestra la lectura local; el código se traduce con `mensajeDe`. */
      falloNube?: "LECTURA_FALLIDA_NUBE" | "LECTURA_SIN_CUPO";
    }
  | { fase: "manual" }
  | { fase: "error"; codigo: string; mensaje: string; reintentable: boolean }
  | { fase: "guardado"; id: string };

export interface ControladorFlujo {
  estado(): EstadoFlujo;
  suscribirse(oyente: (estado: EstadoFlujo) => void): () => void;
  procesar(imagen: Blob): Promise<void>;
  responderConsentimiento(acepta: boolean): void;
  cancelar(): void;
  iniciarManual(): void;
  guardar(documento: DocumentoExtraido): Promise<RegistroDocumento>;
  reiniciar(): void;
}


function documentoVacio(): DocumentoExtraido {
  return {
    tipoDocumento: "factura",
    emisor: null,
    rutEmisor: null,
    receptor: null,
    folio: null,
    fecha: null,
    items: [],
    neto: null,
    exento: null,
    depositoEnvases: null,
    iva: null,
    impuestosAdicionales: [],
    total: null,
    categoria: "otro",
  };
}

// El documento solo tiene valores JSON (texto, números, null, listas y objetos planos).
function clonar<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T;
}

function iguales(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => iguales(x, b[i]));
  }
  const oa = a as Record<string, unknown>;
  const ob = b as Record<string, unknown>;
  const claves = new Set([...Object.keys(oa), ...Object.keys(ob)]);
  for (const k of claves) if (!iguales(oa[k], ob[k])) return false;
  return true;
}

export function crearControladorFlujo(deps: {
  proveedor: ProveedorIA;
  repositorio: RepositorioDocumentos;
  hoy?: () => Date;
}): ControladorFlujo {
  let actual: EstadoFlujo = { fase: "inicio" };
  const oyentes = new Set<(estado: EstadoFlujo) => void>();
  // Cada lectura tiene su "generación"; si cambia, sus resultados tardíos se ignoran.
  let generacion = 0;
  let consentimientoPendiente: ((acepta: boolean) => void) | null = null;
  let abandonarLectura: (() => void) | null = null;
  // Aborta el envío de la lectura en curso (lo que aún no salió del equipo no sale).
  let abortarLectura: AbortController | null = null;
  // Copia privada del documento con el que se entró en la revisión.
  let documentoOriginal: DocumentoExtraido | null = null;
  // Guardado en curso y la revisión a la que pertenece.
  let guardadoEnCurso: { revision: EstadoFlujo; promesa: Promise<RegistroDocumento> } | null = null;

  function fijar(estado: EstadoFlujo): void {
    actual = estado;
    for (const oyente of [...oyentes]) {
      try {
        oyente(estado);
      } catch {
        // Un oyente que falla no debe romper el controlador ni a los demás oyentes.
      }
    }
  }

  // Abandona la lectura en curso: invalida su generación, aborta su señal, responde "no"
  // al diálogo pendiente (así leerDocumento nunca llega a la nube) y resuelve la promesa de procesar.
  function invalidarLectura(): void {
    generacion++;
    const abortar = abortarLectura;
    abortarLectura = null;
    abortar?.abort();
    const pendiente = consentimientoPendiente;
    consentimientoPendiente = null;
    pendiente?.(false);
    const abandonar = abandonarLectura;
    abandonarLectura = null;
    abandonar?.();
  }

  function entrarEnRevision(estado: Extract<EstadoFlujo, { fase: "revision" }>): void {
    documentoOriginal = clonar(estado.documento);
    fijar(estado);
  }

  async function leer(imagen: Blob, gen: number, signal: AbortSignal): Promise<void> {
    const vigente = () => gen === generacion;
    // Si la lectura dejó de estar vigente (p. ej. "Cancelar" en el mismo tick que "Aceptar"),
    // la llamada a la nube se rechaza aquí sin llegar al proveedor real.
    const proveedor: ProveedorIA = {
      disponibleLocal: () => deps.proveedor.disponibleLocal(),
      extraer: (img, destino, opciones) => {
        if (destino === "nube" && (!vigente() || signal.aborted)) {
          return Promise.reject(new Error("La lectura se canceló antes de enviar el documento a la nube."));
        }
        return opciones ? deps.proveedor.extraer(img, destino, opciones) : deps.proveedor.extraer(img, destino);
      },
    };
    try {
      const resultado = await leerDocumento(imagen, {
        proveedor,
        signal,
        hoy: deps.hoy?.(),
        pedirConsentimientoNube: (motivo) => {
          if (!vigente()) return Promise.resolve(false);
          return new Promise<boolean>((resolve) => {
            consentimientoPendiente = (acepta) => {
              consentimientoPendiente = null;
              resolve(acepta);
            };
            fijar({ fase: "consentimiento", motivo });
          });
        },
      });
      if (!vigente()) return;
      if (resultado.estado === "cancelado") {
        fijar({ fase: "manual" });
        return;
      }
      entrarEnRevision({
        fase: "revision",
        documento: resultado.documento,
        validacion: resultado.validacion,
        procedencia: resultado.procedencia,
        lectura: resultado.estado,
        ...(resultado.estado === "revisar" && resultado.falloNube ? { falloNube: resultado.falloNube } : {}),
      });
    } catch (error) {
      if (!vigente()) return;
      fijar(
        error instanceof ErrorLectura
          ? { fase: "error", codigo: error.codigo, mensaje: error.message, reintentable: !error.cuotaAgotada }
          : { fase: "error", codigo: "LECTURA_ERROR_INESPERADO", mensaje: es.LECTURA_ERROR_INESPERADO, reintentable: false },
      );
    }
  }

  return {
    estado: () => actual,

    suscribirse(oyente) {
      oyentes.add(oyente);
      return () => {
        oyentes.delete(oyente);
      };
    },

    procesar(imagen) {
      if (actual.fase === "leyendo" || actual.fase === "consentimiento") {
        return Promise.reject(new Error("Ya hay una lectura en curso."));
      }
      invalidarLectura();
      const gen = generacion;
      const abortador = new AbortController();
      abortarLectura = abortador;
      documentoOriginal = null;
      const abandonada = new Promise<void>((resolve) => {
        abandonarLectura = resolve;
      });
      fijar({ fase: "leyendo", destino: "dispositivo" });
      return Promise.race([leer(imagen, gen, abortador.signal), abandonada]).finally(() => {
        if (gen === generacion) {
          abandonarLectura = null;
          abortarLectura = null;
        }
      });
    },

    responderConsentimiento(acepta) {
      const pendiente = consentimientoPendiente;
      if (!pendiente) return;
      const si = acepta === true;
      if (si) fijar({ fase: "leyendo", destino: "nube" });
      pendiente(si);
    },

    cancelar() {
      if (actual.fase !== "leyendo" && actual.fase !== "consentimiento") return;
      invalidarLectura();
      fijar({ fase: "inicio" });
    },

    iniciarManual() {
      invalidarLectura();
      entrarEnRevision({
        fase: "revision",
        documento: documentoVacio(),
        validacion: { ok: true, errores: [], advertencias: [], sugerencias: [] },
        procedencia: "manual",
        lectura: "manual",
      });
    },

    guardar(documento) {
      const revision = actual;
      if (revision.fase !== "revision" || documentoOriginal === null) {
        return Promise.reject(new Error("No hay un documento para guardar."));
      }
      // Un doble clic no crea dos registros: mientras se guarda esta revisión se devuelve la misma promesa.
      if (guardadoEnCurso?.revision === revision) return guardadoEnCurso.promesa;
      const original = documentoOriginal;
      const promesa = (async () => {
        const validacion = validarDocumento(documento, { hoy: deps.hoy?.() });
        const registro = await deps.repositorio.guardar({
          documento,
          validacion,
          procedencia: revision.procedencia,
          editadoPorUsuario: !iguales(documento, original),
        });
        // Si mientras se guardaba el usuario reinició o empezó otra cosa, no se le cambia la pantalla.
        if (actual === revision) {
          documentoOriginal = null;
          fijar({ fase: "guardado", id: registro.id });
        }
        return registro;
      })();
      const enCurso = { revision, promesa };
      guardadoEnCurso = enCurso;
      // Al terminar (bien o mal) se libera; si falló, un nuevo guardar vuelve a intentarlo.
      const liberar = () => {
        if (guardadoEnCurso === enCurso) guardadoEnCurso = null;
      };
      promesa.then(liberar, liberar);
      return promesa;
    },

    reiniciar() {
      invalidarLectura();
      documentoOriginal = null;
      fijar({ fase: "inicio" });
    },
  };
}

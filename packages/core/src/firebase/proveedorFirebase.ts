import { getGenerativeModel, InferenceMode, type AI, type HybridParams, type Part } from "firebase/ai";
import type { OpcionesExtraccion, Procedencia, ProveedorIA } from "../tipos";
import { esquemaDocumento } from "./esquema";
import { MODELO_NUBE } from "../modeloNube";

/** Modelo de la nube por defecto (Flash-Lite vigente en Firebase AI Logic, nov. 2026). */
export { MODELO_NUBE };

const TIPOS_ADMITIDOS = ["image/jpeg", "image/png"];

/**
 * Opciones de sesión del modelo local; las mismas para availability, create y el SDK.
 * La app las usa (vía `disponibilidadIALocal`) para que el estado mostrado sea el de la lectura local.
 */
export const OPCIONES_IA_LOCAL = {
  expectedInputs: [{ type: "text" as const, languages: ["en"] }, { type: "image" as const }],
  expectedOutputs: [{ type: "text" as const, languages: ["en"] }]
};

const REGLA_MONTOS =
  "Amounts are whole Chilean pesos written without separators: the dot is a thousands separator, so 1.250 means 1250 and 87.430 means 87430.";

const INSTRUCCION =
  "This is a Chilean invoice or receipt. " +
  REGLA_MONTOS +
  " Extract: document type; the ISSUER (the company that issues the document, NOT the customer) and its RUT; the customer name; the folio (the document number after N°); the issue date copied exactly as printed, without reordering or converting it (Chilean dates are written day first); every row of the product table (one object per row, never repeat or invent rows: code, description, quantity, unit price, subtotal, discount, freight, net of the line, specific tax); and the totals box (net, exempt, deposits, IVA, other taxes such as IABA or ILA as a list with name and amount, and the final total). Only include a tax in the list if its box shows a number; leave out boxes that are empty. IVA is never one of the other taxes: it only goes in the IVA field. In every document copy the total exactly as printed and never add the IVA to it. If the document prints a payment condition (for example 'Contado' or '30 días') copy it into condicionPago, and if it prints a due date put that due date copied exactly as printed in fechaVencimiento; leave both out when they are not printed. Never invent values. If the document is a receipt (boleta) it usually has no net amount and no tax table: leave the net out and use the IVA amount printed at the bottom if there is one. On a receipt the amount next to a line can be the unit price when a quantity is shown. In a quantity column a value written like 3/00 means 3 units, not 300.";

// API Prompt de Chrome (global `LanguageModel`), tipada aquí para no depender de la lib DOM.
interface MonitorDescarga {
  addEventListener(tipo: "downloadprogress", oyente: (e: { loaded: number }) => void): void;
}
interface LanguageModelGlobal {
  availability(opciones: object): Promise<string>;
  create(opciones: object & { monitor?: (m: MonitorDescarga) => void }): Promise<{ destroy?: () => void }>;
}

function languageModel(): LanguageModelGlobal | undefined {
  return (globalThis as { LanguageModel?: LanguageModelGlobal }).LanguageModel;
}

function aBase64(bytes: Uint8Array): string {
  let binario = "";
  const bloque = 0x8000;
  for (let i = 0; i < bytes.length; i += bloque) {
    binario += String.fromCharCode(...bytes.subarray(i, i + bloque));
  }
  return btoa(binario);
}

function parametros(destino: Procedencia, modeloNube: string): HybridParams {
  if (destino === "dispositivo") {
    return {
      mode: InferenceMode.ONLY_ON_DEVICE,
      onDeviceParams: {
        createOptions: OPCIONES_IA_LOCAL,
        promptOptions: { responseConstraint: esquemaDocumento }
      }
    };
  }
  return {
    mode: InferenceMode.ONLY_IN_CLOUD,
    inCloudParams: {
      model: modeloNube,
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: esquemaDocumento }
    }
  };
}

/**
 * Valor de `LanguageModel.availability()` con las opciones de la lectura local
 * (`available`, `downloadable`, `downloading`, `unavailable`), o `undefined` si la API no existe o falla.
 */
export async function disponibilidadIALocal(): Promise<string | undefined> {
  const lm = languageModel();
  if (!lm) return undefined;
  try {
    return await lm.availability(OPCIONES_IA_LOCAL);
  } catch {
    return undefined;
  }
}

/** `modeloNube` puede ser una función: se evalúa en cada lectura, para que un cambio de configuración remota aplique sin recrear el proveedor. */
export function crearProveedorFirebase(ai: AI, config: { modeloNube?: string | (() => string) } = {}): ProveedorIA {
  const resolverModelo = (): string =>
    (typeof config.modeloNube === "function" ? config.modeloNube() : config.modeloNube) || MODELO_NUBE;

  return {
    async disponibleLocal() {
      return (await disponibilidadIALocal()) === "available";
    },

    async extraer(imagen: Blob, destino: Procedencia, opciones: OpcionesExtraccion = {}) {
      const { signal } = opciones;
      if (!TIPOS_ADMITIDOS.includes(imagen.type)) {
        throw new Error(`Tipo de imagen no admitido (${imagen.type || "desconocido"}). Usa una imagen JPEG o PNG.`);
      }
      // El SDK solo crea el adaptador de Chrome si existe el global `LanguageModel`
      // y si `ai` viene de la entrada de navegador (que define `chromeAdapterFactory`).
      // Sin adaptador, ONLY_ON_DEVICE terminaría llamando a la nube: se corta aquí,
      // antes de crear el modelo, para que la imagen no salga del equipo.
      if (destino === "dispositivo") {
        if (!languageModel()) {
          throw new Error("La IA local no está disponible en este navegador.");
        }
        if (typeof (ai as { chromeAdapterFactory?: unknown }).chromeAdapterFactory !== "function") {
          throw new Error(
            "La IA local no está disponible: Firebase AI no se inicializó con la versión para navegador."
          );
        }
      }
      const datos = aBase64(new Uint8Array(await imagen.arrayBuffer()));
      const partes: Part[] = [
        { type: "text", text: INSTRUCCION },
        { type: "inlineData", inlineData: { mimeType: imagen.type, data: datos } }
      ];
      // Última comprobación antes de enviar: si se canceló mientras se preparaba la imagen, no sale nada.
      if (signal?.aborted) {
        throw new Error("Se canceló la lectura; el documento no se envió.");
      }
      const modelo = getGenerativeModel(ai, parametros(destino, resolverModelo()));
      // `signal` en SingleRequestOptions: el SDK lo revisa antes de pedir el token de App Check
      // y lo combina con la señal del `fetch`, así que abortar corta el envío en curso.
      const resultado = signal ? await modelo.generateContent(partes, { signal }) : await modelo.generateContent(partes);
      const texto = resultado.response.text();
      try {
        return JSON.parse(texto) as unknown;
      } catch {
        throw new Error("La respuesta del modelo no es un JSON válido; no se pudo leer el documento.");
      }
    }
  };
}

/**
 * Descarga y prepara el modelo local (Gemini Nano) informando el avance entre 0 y 1.
 * Chrome exige que se invoque desde una interacción del usuario (por ejemplo, un clic).
 */
export async function activarIALocal(onProgreso: (fraccion: number) => void): Promise<void> {
  const lm = languageModel();
  if (!lm) {
    throw new Error("La IA local no está disponible en este navegador.");
  }
  if ((await lm.availability(OPCIONES_IA_LOCAL)) === "unavailable") {
    throw new Error("Este equipo no es compatible con la IA local.");
  }
  const sesion = await lm.create({
    ...OPCIONES_IA_LOCAL,
    monitor(m) {
      m.addEventListener("downloadprogress", (e) => onProgreso(e.loaded));
    }
  });
  sesion.destroy?.();
}

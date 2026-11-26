jest.mock("firebase/ai", () => {
  const real = jest.requireActual("firebase/ai");
  return { InferenceMode: real.InferenceMode, getGenerativeModel: jest.fn() };
});

import { getGenerativeModel, InferenceMode, type AI } from "firebase/ai";
import {
  crearProveedorFirebase,
  activarIALocal,
  disponibilidadIALocal,
  esquemaDocumento,
  MODELO_NUBE,
  OPCIONES_IA_LOCAL
} from "../src/firebase";

// `getAI` en navegador devuelve un AIService con `chromeAdapterFactory`; en Node, sin él.
const ai = { chromeAdapterFactory: jest.fn() } as unknown as AI;
const aiNode = {} as AI;
const getGenerativeModelMock = getGenerativeModel as jest.Mock;
const respuesta = { tipoDocumento: "factura", total: 11900, items: [] };

type Global = { LanguageModel?: unknown };
const global_ = globalThis as Global;

function modeloQueResponde(texto: string) {
  const generateContent = jest.fn().mockResolvedValue({ response: { text: () => texto } });
  getGenerativeModelMock.mockReturnValue({ generateContent });
  return generateContent;
}

function languageModelFalso(disponibilidad = "available") {
  const lm = {
    availability: jest.fn().mockResolvedValue(disponibilidad),
    create: jest.fn()
  };
  global_.LanguageModel = lm;
  return lm;
}

const modosUsados = () => getGenerativeModelMock.mock.calls.map((c) => c[1].mode);

beforeEach(() => {
  getGenerativeModelMock.mockReset();
  delete global_.LanguageModel;
});

afterAll(() => {
  delete global_.LanguageModel;
});

describe("crearProveedorFirebase().extraer", () => {
  it("en el dispositivo usa ONLY_ON_DEVICE y nunca PREFER_ON_DEVICE", async () => {
    languageModelFalso();
    modeloQueResponde(JSON.stringify(respuesta));
    await crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/jpeg" }), "dispositivo");
    expect(getGenerativeModelMock).toHaveBeenCalledTimes(1);
    expect(getGenerativeModelMock.mock.calls[0][0]).toBe(ai);
    expect(modosUsados()).toEqual([InferenceMode.ONLY_ON_DEVICE]);
    expect(modosUsados()).not.toContain(InferenceMode.PREFER_ON_DEVICE);
    expect(modosUsados()).not.toContain(InferenceMode.ONLY_IN_CLOUD);
    const params = getGenerativeModelMock.mock.calls[0][1];
    expect(params.onDeviceParams.promptOptions.responseConstraint).toBe(esquemaDocumento);
  });

  it("en la nube usa ONLY_IN_CLOUD con el modelo por defecto y el schema JSON", async () => {
    modeloQueResponde(JSON.stringify(respuesta));
    await crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/png" }), "nube");
    expect(modosUsados()).toEqual([InferenceMode.ONLY_IN_CLOUD]);
    const params = getGenerativeModelMock.mock.calls[0][1];
    expect(params.inCloudParams.model).toBe(MODELO_NUBE);
    expect(MODELO_NUBE).toBe("gemini-3.5-flash-lite");
    expect(params.inCloudParams.generationConfig.responseMimeType).toBe("application/json");
    expect(params.inCloudParams.generationConfig.responseJsonSchema).toBe(esquemaDocumento);
  });

  it("en la nube usa el modelo configurado", async () => {
    modeloQueResponde(JSON.stringify(respuesta));
    await crearProveedorFirebase(ai, { modeloNube: "otro-modelo" }).extraer(new Blob(["x"], { type: "image/png" }), "nube");
    expect(getGenerativeModelMock.mock.calls[0][1].inCloudParams.model).toBe("otro-modelo");
    expect(modosUsados()).toEqual([InferenceMode.ONLY_IN_CLOUD]);
  });

  it("si el modelo configurado es una función, se resuelve en cada lectura", async () => {
    modeloQueResponde(JSON.stringify(respuesta));
    let actual = "modelo-1";
    const proveedor = crearProveedorFirebase(ai, { modeloNube: () => actual });
    await proveedor.extraer(new Blob(["x"], { type: "image/png" }), "nube");
    actual = "modelo-2";
    await proveedor.extraer(new Blob(["x"], { type: "image/png" }), "nube");
    expect(getGenerativeModelMock.mock.calls.map((c) => c[1].inCloudParams.model)).toEqual(["modelo-1", "modelo-2"]);
  });

  it("devuelve el JSON ya parseado de la respuesta", async () => {
    languageModelFalso();
    modeloQueResponde(JSON.stringify(respuesta));
    const r = await crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/jpeg" }), "dispositivo");
    expect(r).toEqual(respuesta);
  });

  it("rechaza con un error claro si la respuesta no es JSON válido", async () => {
    modeloQueResponde("{ total: 11900");
    await expect(
      crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/jpeg" }), "nube")
    ).rejects.toThrow(/no es un JSON válido/);
  });

  it("envía la imagen como parte inline en base64 con su tipo MIME", async () => {
    const generateContent = modeloQueResponde(JSON.stringify(respuesta));
    await crearProveedorFirebase(ai).extraer(new Blob(["hola"], { type: "image/png" }), "nube");
    const partes = generateContent.mock.calls[0][0];
    const inline = partes.find((p: { inlineData?: unknown }) => p.inlineData);
    expect(inline).toEqual({
      type: "inlineData",
      inlineData: { mimeType: "image/png", data: Buffer.from("hola").toString("base64") }
    });
    expect(partes.some((p: { text?: string }) => typeof p.text === "string" && p.text.length > 0)).toBe(true);
  });

  it("pide las fechas tal como están impresas, para que el día y el mes los ordene el código", async () => {
    const generateContent = modeloQueResponde(JSON.stringify(respuesta));
    await crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/png" }), "nube");
    const instruccion: string = generateContent.mock.calls[0][0].find((p: { text?: string }) => p.text).text;
    expect(instruccion).toMatch(/issue date copied exactly as printed/);
    expect(instruccion).toMatch(/due date copied exactly as printed/);
    expect(instruccion).toMatch(/day first/);
    expect(instruccion).not.toMatch(/YYYY-MM-DD|\d{4}-\d{2}-\d{2}/);
  });

  it("pide copiar el total impreso y no repetir el IVA entre los otros impuestos", async () => {
    const generateContent = modeloQueResponde(JSON.stringify(respuesta));
    await crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/png" }), "nube");
    const instruccion: string = generateContent.mock.calls[0][0].find((p: { text?: string }) => p.text).text;
    expect(instruccion).toMatch(/copy the total exactly as printed and never add the IVA to it/);
    expect(instruccion).toMatch(/IVA is never one of the other taxes/);
  });

  it.each(["image/webp", "application/pdf", ""])(
    "rechaza el tipo %p antes de llamar al modelo",
    async (tipo) => {
      languageModelFalso();
      modeloQueResponde(JSON.stringify(respuesta));
      for (const destino of ["dispositivo", "nube"] as const) {
        await expect(
          crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: tipo }), destino)
        ).rejects.toThrow(/JPEG o PNG/);
      }
      expect(getGenerativeModelMock).not.toHaveBeenCalled();
    }
  );

  it("sin LanguageModel no lee en el dispositivo ni cae a la nube", async () => {
    modeloQueResponde(JSON.stringify(respuesta));
    await expect(
      crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/jpeg" }), "dispositivo")
    ).rejects.toThrow(/IA local/);
    expect(getGenerativeModelMock).not.toHaveBeenCalled();
  });

  it("con LanguageModel pero sin adaptador de Chrome en el SDK, rechaza sin enviar nada", async () => {
    languageModelFalso();
    const generateContent = modeloQueResponde(JSON.stringify(respuesta));
    await expect(
      crearProveedorFirebase(aiNode).extraer(new Blob(["x"], { type: "image/jpeg" }), "dispositivo")
    ).rejects.toThrow(/IA local no está disponible.*navegador/);
    expect(getGenerativeModelMock).not.toHaveBeenCalled();
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("en la nube no exige el adaptador de Chrome", async () => {
    modeloQueResponde(JSON.stringify(respuesta));
    await expect(
      crearProveedorFirebase(aiNode).extraer(new Blob(["x"], { type: "image/png" }), "nube")
    ).resolves.toEqual(respuesta);
    expect(modosUsados()).toEqual([InferenceMode.ONLY_IN_CLOUD]);
  });
});

describe("crearProveedorFirebase().extraer con señal de cancelación", () => {
  it.each(["dispositivo", "nube"] as const)(
    "con la señal ya abortada rechaza en %p sin llamar a generateContent",
    async (destino) => {
      languageModelFalso();
      const generateContent = modeloQueResponde(JSON.stringify(respuesta));
      const controlador = new AbortController();
      controlador.abort();
      await expect(
        crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/png" }), destino, { signal: controlador.signal })
      ).rejects.toThrow("Se canceló la lectura; el documento no se envió.");
      expect(generateContent).not.toHaveBeenCalled();
    }
  );

  it("si la señal se aborta mientras se prepara la imagen, no envía nada", async () => {
    const generateContent = modeloQueResponde(JSON.stringify(respuesta));
    const controlador = new AbortController();
    const imagen = new Blob(["x"], { type: "image/png" });
    const original = imagen.arrayBuffer.bind(imagen);
    imagen.arrayBuffer = async () => {
      const bytes = await original();
      controlador.abort();
      return bytes;
    };
    await expect(
      crearProveedorFirebase(ai).extraer(imagen, "nube", { signal: controlador.signal })
    ).rejects.toThrow(/no se envió/);
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("con la señal viva la pasa al SDK en las opciones de la petición", async () => {
    const generateContent = modeloQueResponde(JSON.stringify(respuesta));
    const { signal } = new AbortController();
    await expect(
      crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/png" }), "nube", { signal })
    ).resolves.toEqual(respuesta);
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent.mock.calls[0][1]).toEqual({ signal });
    expect(generateContent.mock.calls[0][1].signal).toBe(signal);
    expect(modosUsados()).toEqual([InferenceMode.ONLY_IN_CLOUD]);
  });

  it("sin señal no pasa opciones de petición al SDK", async () => {
    const generateContent = modeloQueResponde(JSON.stringify(respuesta));
    await crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/png" }), "nube");
    expect(generateContent.mock.calls[0]).toHaveLength(1);
  });
});

describe("crearProveedorFirebase().disponibleLocal", () => {
  it("es true solo si availability responde \"available\"", async () => {
    const lm = languageModelFalso("available");
    await expect(crearProveedorFirebase(ai).disponibleLocal()).resolves.toBe(true);
    expect(lm.availability).toHaveBeenCalledWith(
      expect.objectContaining({ expectedInputs: expect.arrayContaining([{ type: "image" }]) })
    );
  });

  it.each(["downloadable", "downloading", "unavailable"])("es false si availability responde %p", async (d) => {
    languageModelFalso(d);
    await expect(crearProveedorFirebase(ai).disponibleLocal()).resolves.toBe(false);
  });

  it("es false si LanguageModel no existe", async () => {
    await expect(crearProveedorFirebase(ai).disponibleLocal()).resolves.toBe(false);
  });

  it("es false si availability lanza", async () => {
    const lm = languageModelFalso();
    lm.availability.mockRejectedValue(new Error("boom"));
    await expect(crearProveedorFirebase(ai).disponibleLocal()).resolves.toBe(false);
  });

  it("nunca crea un modelo de Firebase", async () => {
    languageModelFalso();
    await crearProveedorFirebase(ai).disponibleLocal();
    expect(getGenerativeModelMock).not.toHaveBeenCalled();
  });
});

describe("OPCIONES_IA_LOCAL y disponibilidadIALocal", () => {
  it("las opciones de sesión de la IA local son texto en inglés e imagen de entrada y texto en inglés de salida", () => {
    expect(OPCIONES_IA_LOCAL).toEqual({
      expectedInputs: [{ type: "text", languages: ["en"] }, { type: "image" }],
      expectedOutputs: [{ type: "text", languages: ["en"] }]
    });
  });

  it("availability, create y el SDK usan exactamente esas opciones", async () => {
    const lm = languageModelFalso("available");
    lm.create.mockResolvedValue({});
    modeloQueResponde(JSON.stringify(respuesta));
    await crearProveedorFirebase(ai).disponibleLocal();
    await activarIALocal(() => {});
    await crearProveedorFirebase(ai).extraer(new Blob(["x"], { type: "image/png" }), "dispositivo");
    for (const [opciones] of lm.availability.mock.calls) expect(opciones).toEqual(OPCIONES_IA_LOCAL);
    expect(lm.create.mock.calls[0][0]).toEqual(expect.objectContaining(OPCIONES_IA_LOCAL));
    expect(getGenerativeModelMock.mock.calls[0][1].onDeviceParams.createOptions).toEqual(OPCIONES_IA_LOCAL);
  });

  it("disponibilidadIALocal devuelve lo que responde availability, o undefined sin API o si lanza", async () => {
    await expect(disponibilidadIALocal()).resolves.toBeUndefined();
    const lm = languageModelFalso("downloadable");
    await expect(disponibilidadIALocal()).resolves.toBe("downloadable");
    expect(lm.availability).toHaveBeenCalledWith(OPCIONES_IA_LOCAL);
    lm.availability.mockRejectedValue(new Error("boom"));
    await expect(disponibilidadIALocal()).resolves.toBeUndefined();
  });
});

describe("activarIALocal", () => {
  it("crea la sesión con monitor e informa el progreso de la descarga", async () => {
    const lm = languageModelFalso("downloadable");
    const destroy = jest.fn();
    lm.create.mockImplementation(async (opciones: { monitor(m: unknown): void }) => {
      const oyentes: ((e: { loaded: number }) => void)[] = [];
      opciones.monitor({ addEventListener: (_t: string, f: (e: { loaded: number }) => void) => oyentes.push(f) });
      oyentes.forEach((f) => f({ loaded: 0.5 }));
      oyentes.forEach((f) => f({ loaded: 1 }));
      return { destroy };
    });
    const progreso: number[] = [];
    await activarIALocal((f) => progreso.push(f));
    expect(progreso).toEqual([0.5, 1]);
    expect(lm.create).toHaveBeenCalledWith(
      expect.objectContaining({ expectedInputs: expect.arrayContaining([{ type: "image" }]) })
    );
    expect(getGenerativeModelMock).not.toHaveBeenCalled();
  });

  it("rechaza con un error claro si LanguageModel no existe", async () => {
    await expect(activarIALocal(() => {})).rejects.toThrow(/IA local/);
  });

  it("rechaza si el equipo no es compatible", async () => {
    const lm = languageModelFalso("unavailable");
    await expect(activarIALocal(() => {})).rejects.toThrow(/no es compatible/);
    expect(lm.create).not.toHaveBeenCalled();
  });
});

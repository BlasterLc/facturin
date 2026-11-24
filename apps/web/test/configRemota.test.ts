import { MODELO_NUBE } from "@facturin/core";

const fetchAndActivate = jest.fn();
const valores: Record<string, string> = {};
jest.mock("firebase/remote-config", () => ({
  getRemoteConfig: jest.fn(() => ({ settings: {}, defaultConfig: {} })),
  fetchAndActivate: (...args: unknown[]) => fetchAndActivate(...args),
  getValue: (_rc: unknown, clave: string) => ({ asString: () => valores[clave] ?? "" }),
}));
jest.mock("../src/lib/firebase", () => ({ inicializarFirebase: () => ({ app: {}, ai: {} }) }));

import {
  CONFIG_REMOTA_POR_DEFECTO,
  cargarConfigRemota,
  configRemotaActual,
  interpretarConfigRemota,
  reiniciarConfigRemota,
} from "../src/lib/configRemota";

const defecto = { umbralAlzaPct: 3, margenObjetivoPct: 25, modeloNube: MODELO_NUBE };

describe("interpretarConfigRemota", () => {
  it("sin valores usa los de por defecto", () => {
    expect(interpretarConfigRemota({})).toEqual(defecto);
    expect(CONFIG_REMOTA_POR_DEFECTO).toEqual(defecto);
  });

  it("acepta valores válidos, también como texto", () => {
    expect(interpretarConfigRemota({ umbral_alza_pct: "5", margen_objetivo_pct: 30, modelo_nube: "gemini-x" })).toEqual({
      umbralAlzaPct: 5, margenObjetivoPct: 30, modeloNube: "gemini-x",
    });
  });

  it.each([
    [{ umbral_alza_pct: "abc" }],
    [{ umbral_alza_pct: -1 }],
    [{ umbral_alza_pct: 0 }],
    [{ umbral_alza_pct: 101 }],
    [{ margen_objetivo_pct: 0 }],
    [{ margen_objetivo_pct: 100 }],
    [{ margen_objetivo_pct: "" }],
    [{ modelo_nube: "" }],
    [{ modelo_nube: "   " }],
    [{ modelo_nube: 42 }],
  ])("valores basura %j caen al valor por defecto", (basura) => {
    expect(interpretarConfigRemota(basura)).toEqual(defecto);
  });
});

describe("cargarConfigRemota", () => {
  beforeEach(() => reiniciarConfigRemota());
  afterEach(() => {
    jest.useRealTimers();
    fetchAndActivate.mockReset();
    for (const k of Object.keys(valores)) delete valores[k];
  });

  it("devuelve los valores publicados y los deja en configRemotaActual", async () => {
    fetchAndActivate.mockResolvedValue(true);
    Object.assign(valores, { umbral_alza_pct: "6", margen_objetivo_pct: "35", modelo_nube: "gemini-y" });
    const config = await cargarConfigRemota();
    expect(config).toEqual({ umbralAlzaPct: 6, margenObjetivoPct: 35, modeloNube: "gemini-y" });
    expect(configRemotaActual()).toEqual(config);
  });

  it("sin conexión (el fetch falla) devuelve los valores por defecto y no rechaza", async () => {
    fetchAndActivate.mockRejectedValue(new Error("offline"));
    await expect(cargarConfigRemota()).resolves.toEqual(defecto);
    expect(configRemotaActual()).toEqual(defecto);
  });

  it("si tarda más de 3 s devuelve los valores por defecto", async () => {
    jest.useFakeTimers();
    fetchAndActivate.mockReturnValue(new Promise(() => undefined));
    const promesa = cargarConfigRemota();
    await jest.advanceTimersByTimeAsync(3100);
    await expect(promesa).resolves.toEqual(defecto);
  });
});

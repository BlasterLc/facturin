import { leerDocumento, ErrorLectura } from "../src/leerDocumento";
import * as normalizarDocumentoModulo from "../src/normalizarDocumento";
import * as validarModulo from "../src/validar";
import type { MotivoEscalamiento, ProveedorIA } from "../src/tipos";
import { facturaReal } from "./fixtures/documentos";

const hoy = new Date("2026-11-22T00:00:00Z");
const imagen = new Blob(["x"]);
const roto = { ...facturaReal, neto: 25513, iva: 4186 };

function proveedor(local: boolean, extraer: jest.Mock): ProveedorIA {
  return { disponibleLocal: jest.fn().mockResolvedValue(local), extraer };
}
const destinos = (extraer: jest.Mock) => extraer.mock.calls.map((c) => c[1]);

describe("leerDocumento", () => {
  it("local que cuadra: ok sin pedir consentimiento", async () => {
    const extraer = jest.fn().mockResolvedValue(facturaReal);
    const consentimiento = jest.fn();
    const r = await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: consentimiento, hoy });
    expect(r.estado).toBe("ok");
    expect(r.estado !== "cancelado" && r.procedencia).toBe("dispositivo");
    expect(consentimiento).not.toHaveBeenCalled();
    expect(extraer).toHaveBeenCalledTimes(1);
    expect(extraer).toHaveBeenCalledWith(imagen, "dispositivo");
  });

  it("local no cuadra, consentimiento true, nube cuadra: ok desde la nube", async () => {
    const extraer = jest.fn().mockResolvedValueOnce(roto).mockResolvedValueOnce(facturaReal);
    const consentimiento = jest.fn().mockResolvedValue(true);
    const r = await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: consentimiento, hoy });
    expect(r.estado).toBe("ok");
    expect(r.estado !== "cancelado" && r.procedencia).toBe("nube");
    const motivo = consentimiento.mock.calls[0][0] as MotivoEscalamiento;
    expect(motivo.tipo).toBe("lectura-no-cuadra");
    expect(motivo.tipo === "lectura-no-cuadra" && motivo.validacion.ok).toBe(false);
    expect(motivo.tipo === "lectura-no-cuadra" && motivo.documento.neto).toBe(roto.neto);
    expect(destinos(extraer)).toEqual(["dispositivo", "nube"]);
  });

  it("local no cuadra y consentimiento false: revisar en el dispositivo, sin nube", async () => {
    const extraer = jest.fn().mockResolvedValue(roto);
    const r = await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: jest.fn().mockResolvedValue(false), hoy });
    expect(r.estado).toBe("revisar");
    expect(r.estado !== "cancelado" && r.procedencia).toBe("dispositivo");
    expect(destinos(extraer)).not.toContain("nube");
  });

  it("sin IA local y consentimiento true: lee en la nube", async () => {
    const extraer = jest.fn().mockResolvedValue(facturaReal);
    const consentimiento = jest.fn().mockResolvedValue(true);
    const r = await leerDocumento(imagen, { proveedor: proveedor(false, extraer), pedirConsentimientoNube: consentimiento, hoy });
    expect(consentimiento).toHaveBeenCalledWith({ tipo: "sin-ia-local" });
    expect(r.estado).toBe("ok");
    expect(r.estado !== "cancelado" && r.procedencia).toBe("nube");
    expect(destinos(extraer)).toEqual(["nube"]);
  });

  it("sin IA local y consentimiento false: cancelado sin llamar a extraer", async () => {
    const extraer = jest.fn();
    const r = await leerDocumento(imagen, { proveedor: proveedor(false, extraer), pedirConsentimientoNube: jest.fn().mockResolvedValue(false), hoy });
    expect(r).toEqual({ estado: "cancelado" });
    expect(extraer).not.toHaveBeenCalled();
  });

  it.each([
    ["rechaza", () => jest.fn().mockRejectedValue(new Error("boom"))],
    ["lanza síncronamente", () => jest.fn(() => { throw new Error("boom"); })],
    ["devuelve algo distinto de true", () => jest.fn().mockResolvedValue("true")],
  ])("consentimiento que %s cuenta como no: nunca se llama a la nube", async (_n, crear) => {
    const extraer = jest.fn().mockResolvedValue(roto);
    const r = await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: crear() as never, hoy });
    expect(r.estado).toBe("revisar");
    expect(destinos(extraer)).not.toContain("nube");
  });

  it("sin IA local y consentimiento que rechaza: cancelado y nunca nube", async () => {
    const extraer = jest.fn();
    const r = await leerDocumento(imagen, { proveedor: proveedor(false, extraer), pedirConsentimientoNube: jest.fn().mockRejectedValue(new Error("x")), hoy });
    expect(r).toEqual({ estado: "cancelado" });
    expect(destinos(extraer)).not.toContain("nube");
  });

  it("extraer local lanza: pide consentimiento lectura-fallida y lee en la nube si acepta", async () => {
    const extraer = jest.fn().mockRejectedValueOnce(new Error("modelo")).mockResolvedValueOnce(facturaReal);
    const consentimiento = jest.fn().mockResolvedValue(true);
    const r = await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: consentimiento, hoy });
    expect(consentimiento).toHaveBeenCalledWith({ tipo: "lectura-fallida" });
    expect(r.estado).toBe("ok");
    expect(r.estado !== "cancelado" && r.procedencia).toBe("nube");
  });

  it("extraer local lanza y el usuario rechaza: cancelado, nunca nube", async () => {
    const extraer = jest.fn().mockRejectedValue(new Error("modelo"));
    const r = await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: jest.fn().mockResolvedValue(false), hoy });
    expect(r).toEqual({ estado: "cancelado" });
    expect(destinos(extraer)).not.toContain("nube");
  });

  it("extraer local lanza y el consentimiento rechaza: cancelado, nunca nube", async () => {
    const extraer = jest.fn().mockRejectedValue(new Error("modelo"));
    const r = await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: jest.fn().mockRejectedValue(new Error("x")), hoy });
    expect(r).toEqual({ estado: "cancelado" });
    expect(destinos(extraer)).not.toContain("nube");
  });

  it("local devuelve algo que no es objeto: se trata como vacío y pasa por lectura-no-cuadra", async () => {
    const extraer = jest.fn().mockResolvedValueOnce("basura").mockResolvedValueOnce(facturaReal);
    const consentimiento = jest.fn().mockResolvedValue(true);
    const r = await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: consentimiento, hoy });
    expect(consentimiento.mock.calls[0][0].tipo).toBe("lectura-no-cuadra");
    expect(r.estado).toBe("ok");
  });

  it("la nube también no cuadra: revisar con procedencia nube", async () => {
    const extraer = jest.fn().mockResolvedValue(roto);
    const r = await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: jest.fn().mockResolvedValue(true), hoy });
    expect(r.estado).toBe("revisar");
    expect(r.estado !== "cancelado" && r.procedencia).toBe("nube");
    expect(destinos(extraer)).toEqual(["dispositivo", "nube"]);
  });

  it("con signal en las opciones la entrega tal cual a cada extraer", async () => {
    const extraer = jest.fn().mockResolvedValueOnce(roto).mockResolvedValueOnce(facturaReal);
    const { signal } = new AbortController();
    await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: jest.fn().mockResolvedValue(true), hoy, signal });
    expect(extraer.mock.calls).toEqual([
      [imagen, "dispositivo", { signal }],
      [imagen, "nube", { signal }],
    ]);
    expect(extraer.mock.calls[0][2].signal).toBe(signal);
  });

  it("sin signal llama a extraer solo con imagen y destino", async () => {
    const extraer = jest.fn().mockResolvedValueOnce(roto).mockResolvedValueOnce(facturaReal);
    await leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: jest.fn().mockResolvedValue(true), hoy });
    expect(extraer.mock.calls).toEqual([
      [imagen, "dispositivo"],
      [imagen, "nube"],
    ]);
  });

  const trasNoCuadrar = (causa: unknown, signal?: AbortSignal) =>
    leerDocumento(imagen, {
      proveedor: proveedor(true, jest.fn().mockResolvedValueOnce(roto).mockRejectedValueOnce(causa)),
      pedirConsentimientoNube: jest.fn().mockResolvedValue(true),
      signal,
      hoy,
    });

  it("la nube falla después de una lectura local: conserva la local y dice por qué", async () => {
    await expect(trasNoCuadrar(new Error("red caída"))).resolves.toMatchObject({
      estado: "revisar",
      procedencia: "dispositivo",
      documento: { neto: roto.neto },
      falloNube: "LECTURA_FALLIDA_NUBE",
    });
  });

  it("si la nube respondió 429 tras una lectura local, avisa del límite", async () => {
    const causa = Object.assign(new Error("429"), { customErrorData: { status: 429 } });
    await expect(trasNoCuadrar(causa)).resolves.toMatchObject({ procedencia: "dispositivo", falloNube: "LECTURA_SIN_CUPO" });
  });

  it("si se canceló la lectura, el fallo de la nube no devuelve la local", async () => {
    const abortador = new AbortController();
    abortador.abort();
    await expect(trasNoCuadrar(new Error("cancelada"), abortador.signal)).rejects.toBeInstanceOf(ErrorLectura);
  });

  it("la nube falla sin lectura local previa: rechaza y conserva la causa", async () => {
    const causa = new Error("red caída");
    const p = falloEnNube(causa);
    await expect(p).rejects.toBeInstanceOf(ErrorLectura);
    await expect(p).rejects.toMatchObject({ cause: causa });
  });

  // Forma del AIError de @firebase/ai cuando el servidor responde con un código HTTP de error.
  const errorHttp = (status: number) =>
    Object.assign(new Error(`Error fetching: [${status}]`), { code: "AI/fetch-error", customErrorData: { status } });
  const falloEnNube = (causa: unknown) =>
    leerDocumento(imagen, {
      proveedor: proveedor(false, jest.fn().mockRejectedValue(causa)),
      pedirConsentimientoNube: jest.fn().mockResolvedValue(true),
      hoy,
    });

  it("la nube responde 429: dice que se alcanzó el límite y conserva la causa", async () => {
    const causa = errorHttp(429);
    const p = falloEnNube(causa);
    await expect(p).rejects.toBeInstanceOf(ErrorLectura);
    await expect(p).rejects.toMatchObject({
      cuotaAgotada: true,
      cause: causa,
      message: "Se alcanzó el límite de lecturas en la nube. Escribe los datos a mano o vuelve a intentarlo más tarde.",
    });
  });

  it.each([
    ["500", errorHttp(500)],
    ["403", errorHttp(403)],
    ["un error sin código HTTP", new Error("429 en el texto no basta")],
    ["algo que no es un Error", null],
  ])("la nube falla con %s: mantiene el mensaje general y no marca la cuota", async (_n, causa) => {
    await expect(falloEnNube(causa)).rejects.toMatchObject({
      cuotaAgotada: false,
      message: "No se pudo leer el documento en la nube.",
    });
  });

  describe("un error del propio código sobre la lectura local", () => {
    afterEach(() => jest.restoreAllMocks());

    it.each([
      ["normalizarDocumento", () => jest.spyOn(normalizarDocumentoModulo, "normalizarDocumento")],
      ["validarDocumento", () => jest.spyOn(validarModulo, "validarDocumento")],
    ])("si %s lanza, se propaga tal cual sin pedir consentimiento ni ir a la nube", async (_n, espiar) => {
      const bug = new TypeError("bug local");
      espiar().mockImplementationOnce(() => {
        throw bug;
      });
      const extraer = jest.fn().mockResolvedValue(facturaReal);
      const consentimiento = jest.fn().mockResolvedValue(true);
      const p = leerDocumento(imagen, { proveedor: proveedor(true, extraer), pedirConsentimientoNube: consentimiento, hoy });
      await expect(p).rejects.toBe(bug);
      expect(consentimiento).not.toHaveBeenCalled();
      expect(destinos(extraer)).toEqual(["dispositivo"]);
    });
  });
});

import { detectarRepetida } from "../../src/costos/repetida";
import type { DocumentoExtraido, RegistroDocumento } from "../../src/tipos";

const RUT = "76.123.456-7";
const doc = (extra: Partial<DocumentoExtraido> = {}): DocumentoExtraido => ({
  tipoDocumento: "factura",
  emisor: "Distribuidora",
  rutEmisor: RUT,
  receptor: null,
  folio: "48213",
  fecha: "2026-11-12",
  items: [],
  neto: null,
  exento: null,
  depositoEnvases: null,
  iva: null,
  impuestosAdicionales: [],
  total: 412380,
  categoria: "alimentacion",
  ...extra,
});
const reg = (id: string, documento: DocumentoExtraido, creadoEn = "2026-11-12T10:00:00.000Z"): RegistroDocumento => ({
  id,
  creadoEn,
  documento,
  validacion: { ok: true, errores: [], advertencias: [], sugerencias: [] },
  procedencia: "dispositivo",
  editadoPorUsuario: false,
});

describe("detectarRepetida", () => {
  it("detecta el mismo emisor y folio", () => {
    expect(detectarRepetida(doc(), [reg("a", doc({ total: 1, fecha: "2026-10-01" }))])).toEqual({
      regla: "mismo-folio", registroId: "a", folio: "48213", fecha: "2026-10-01",
    });
  });

  it("detecta el mismo emisor, total y fecha con otro folio", () => {
    expect(detectarRepetida(doc(), [reg("a", doc({ folio: "48214" }))])).toMatchObject({
      regla: "mismo-total-y-fecha", registroId: "a",
    });
  });

  it("no detecta otro emisor ni distinto total", () => {
    expect(detectarRepetida(doc(), [reg("a", doc({ rutEmisor: "99.999.999-9" }))])).toBeNull();
    expect(detectarRepetida(doc(), [reg("a", doc({ folio: "1", total: 5 }))])).toBeNull();
  });

  it("sin rutEmisor nunca es repetida", () => {
    expect(detectarRepetida(doc({ rutEmisor: null }), [reg("a", doc({ rutEmisor: null }))])).toBeNull();
  });

  it("un folio nulo o de ceros no cuenta; total 0 o fecha nula tampoco", () => {
    expect(detectarRepetida(doc({ folio: null, total: 5 }), [reg("a", doc({ folio: null, total: 6 }))])).toBeNull();
    expect(detectarRepetida(doc({ folio: "000", total: 5 }), [reg("a", doc({ folio: "000", total: 6 }))])).toBeNull();
    expect(detectarRepetida(doc({ folio: "1", total: 0 }), [reg("a", doc({ folio: "2", total: 0 }))])).toBeNull();
    expect(detectarRepetida(doc({ folio: "1", fecha: null }), [reg("a", doc({ folio: "2", fecha: null }))])).toBeNull();
  });

  it("excluirId ignora el propio registro", () => {
    expect(detectarRepetida(doc(), [reg("a", doc())], { excluirId: "a" })).toBeNull();
  });

  it("prefiere la regla del folio y, dentro de una regla, el registro más reciente", () => {
    const porTotal = reg("t", doc({ folio: "9" }), "2026-11-13T10:00:00.000Z");
    const folioViejo = reg("f1", doc({ total: 1 }), "2026-11-01T10:00:00.000Z");
    const folioNuevo = reg("f2", doc({ total: 2 }), "2026-11-05T10:00:00.000Z");
    expect(detectarRepetida(doc(), [porTotal, folioViejo, folioNuevo])?.registroId).toBe("f2");
  });
});

describe("folio con ceros a la izquierda", () => {
  test("0048213 y 48213 del mismo emisor son la misma factura", () => {
    const resultado = detectarRepetida(doc({ folio: "48213", total: 1 }), [reg("a", doc({ folio: "0048213" }))]);
    expect(resultado?.regla).toBe("mismo-folio");
  });
});

import { claveFolio, resumenPagos } from "../../src";
import type { DocumentoExtraido, Pago, PagoListado, RegistroDocumento } from "../../src";
import { facturaReal } from "../fixtures/documentos";

const hoy = "2026-11-25";
const vence = (vencimiento: string): Pago => ({ plazoDias: 30, vencimiento, pagadoEn: null });
const pagado = (vencimiento: string, pagadoEn: string): Pago => ({ ...vence(vencimiento), pagadoEn });

let orden = 0;
function reg(id: string, pago?: Pago, documento: Partial<DocumentoExtraido> = {}): RegistroDocumento {
  orden += 1;
  return {
    id,
    creadoEn: new Date(Date.UTC(2026, 10, 1, 0, 0, orden)).toISOString(),
    documento: { ...facturaReal, rutEmisor: "76123456-7", folio: id, total: 1000, ...documento },
    validacion: { ok: true, errores: [], advertencias: [], sugerencias: [] },
    procedencia: "dispositivo",
    editadoPorUsuario: false,
    pago,
  };
}

const ids = (grupo: PagoListado[]) => grupo.map((p) => p.registro.id);
const repetidas = (grupo: PagoListado[]) => grupo.map((p) => p.repetida);

describe("claveFolio", () => {
  test.each([
    ["0048", "48"],
    [" 48 ", "48"],
    ["A-007", "A-007"],
  ])("%p es %p", (folio, clave) => {
    expect(claveFolio(folio)).toBe(clave);
  });

  test.each([null, "", "  ", "000"])("%p no identifica una factura", (folio) => {
    expect(claveFolio(folio)).toBeNull();
  });
});

describe("resumen de pagos", () => {
  test("agrupa por vencimiento con los límites hoy y hoy + 7", () => {
    const r = resumenPagos(
      [
        reg("1", vence("2026-11-24")),
        reg("2", vence("2026-11-25")),
        reg("3", vence("2026-12-02")),
        reg("4", vence("2026-12-03")),
        reg("5"),
        reg("6", pagado("2026-11-01", "2026-11-02T00:00:00.000Z")),
      ],
      hoy,
    );
    expect([ids(r.vencidas), ids(r.proximas), ids(r.posteriores), ids(r.sinPlazo), ids(r.pagadas)]).toEqual([
      ["1"], ["2", "3"], ["4"], ["5"], ["6"],
    ]);
    expect([r.totalVencido, r.totalProximas, r.totalPorPagar]).toEqual([1000, 2000, 4000]);
  });

  test("ordena cada grupo: por vencimiento, sin plazo por lo último guardado y pagadas por lo último pagado", () => {
    const r = resumenPagos(
      [
        reg("1", vence("2026-12-20")),
        reg("2", vence("2026-12-10")),
        reg("3"),
        reg("4"),
        reg("5", pagado("2026-11-01", "2026-11-02T00:00:00.000Z")),
        reg("6", pagado("2026-11-01", "2026-11-03T00:00:00.000Z")),
      ],
      hoy,
    );
    expect([ids(r.posteriores), ids(r.sinPlazo), ids(r.pagadas)]).toEqual([["2", "1"], ["4", "3"], ["6", "5"]]);
  });

  test("ignora boletas y documentos 'otro'", () => {
    const r = resumenPagos(
      [reg("1", vence("2026-12-01"), { tipoDocumento: "boleta" }), reg("2", vence("2026-12-01"), { tipoDocumento: "otro" })],
      hoy,
    );
    expect(r).toEqual({
      vencidas: [], proximas: [], posteriores: [], sinPlazo: [], pagadas: [],
      totalPorPagar: 0, totalVencido: 0, totalProximas: 0,
    });
  });

  test("folio con y sin ceros a la izquierda cuenta una vez", () => {
    const r = resumenPagos(
      [reg("1", vence("2026-12-01"), { folio: "0048" }), reg("2", vence("2026-12-01"), { folio: "48" })],
      hoy,
    );
    expect(r.totalPorPagar).toBe(1000);
    expect(ids(r.proximas)).toEqual(["1", "2"]);
    expect(repetidas(r.proximas)).toEqual([false, true]);
  });

  test("si la primera copia no tiene plazo, cuenta la que sí lo tiene", () => {
    const r = resumenPagos([reg("1", undefined, { folio: "48" }), reg("2", vence("2026-12-01"), { folio: "48" })], hoy);
    expect(r.totalPorPagar).toBe(1000);
    expect(repetidas(r.proximas)).toEqual([false]);
    expect(repetidas(r.sinPlazo)).toEqual([true]);
  });

  test("si una copia ya está pagada y es la primera, la otra no suma", () => {
    const r = resumenPagos(
      [
        reg("1", pagado("2026-12-01", "2026-11-20T00:00:00.000Z"), { folio: "48" }),
        reg("2", vence("2026-12-01"), { folio: "48" }),
      ],
      hoy,
    );
    expect(r.totalPorPagar).toBe(0);
    expect(repetidas(r.proximas)).toEqual([true]);
  });

  test("si se paga la segunda copia, la deuda deja de estar por pagar", () => {
    const r = resumenPagos(
      [
        reg("1", vence("2026-12-01"), { folio: "48" }),
        reg("2", pagado("2026-12-01", "2026-11-20T00:00:00.000Z"), { folio: "48" }),
      ],
      hoy,
    );
    expect(r.totalPorPagar).toBe(0);
    expect(repetidas(r.proximas)).toEqual([true]);
    expect(repetidas(r.pagadas)).toEqual([false]);
  });

  test("una copia pagada gana a las anteriores sin plazo y pendientes", () => {
    const r = resumenPagos(
      [
        reg("1", undefined, { folio: "48" }),
        reg("2", vence("2026-12-01"), { folio: "48" }),
        reg("3", pagado("2026-12-01", "2026-11-20T00:00:00.000Z"), { folio: "48" }),
      ],
      hoy,
    );
    expect(r.totalPorPagar).toBe(0);
    expect([repetidas(r.sinPlazo), repetidas(r.proximas), repetidas(r.pagadas)]).toEqual([[true], [true], [false]]);
  });

  test("mismo folio de otro proveedor no es repetida", () => {
    const r = resumenPagos(
      [
        reg("1", vence("2026-12-01"), { folio: "48" }),
        reg("2", vence("2026-12-01"), { folio: "48", rutEmisor: "12345678-5" }),
      ],
      hoy,
    );
    expect(r.totalPorPagar).toBe(2000);
  });

  test("sin folio o sin RUT nunca se consideran copias", () => {
    const r = resumenPagos(
      [
        reg("1", vence("2026-12-01"), { folio: null }),
        reg("2", vence("2026-12-01"), { folio: null }),
        reg("3", vence("2026-12-01"), { folio: "48", rutEmisor: null }),
        reg("4", vence("2026-12-01"), { folio: "48", rutEmisor: null }),
      ],
      hoy,
    );
    expect(r.totalPorPagar).toBe(4000);
  });

  test("sin total se lista y suma 0", () => {
    const r = resumenPagos([reg("1", vence("2026-12-01"), { total: null })], hoy);
    expect(ids(r.proximas)).toEqual(["1"]);
    expect(r.totalPorPagar).toBe(0);
  });
});

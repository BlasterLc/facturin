import type { RegistroDocumento } from "@facturin/core";
import { parsearCantidad } from "../../src/features/app/lib/cantidad";
import { estadoRecepcion } from "../../src/features/app/lib/recepcion";
import { diasHasta } from "../../src/features/app/lib/vencimiento";
import { avisosDe } from "../../src/features/app/logica/avisos";
import { nuevo } from "./datos";

let n = 0;
function registro(
  documento: Parameters<typeof nuevo>[0] = {},
  extras: Partial<RegistroDocumento> = {},
): RegistroDocumento {
  n += 1;
  return { ...nuevo({ folio: String(1000 + n), ...documento }), id: `id-${n}`, creadoEn: `2026-11-01T00:00:${String(n).padStart(2, "0")}Z`, ...extras };
}

const hoy = "2026-11-21";
const pendiente = (vencimiento: string) => ({ plazoDias: 30, vencimiento, pagadoEn: null });

describe("parsearCantidad", () => {
  it("devuelve null si no hay un número", () => {
    expect(parsearCantidad("", 10)).toBeNull();
    expect(parsearCantidad("abc", 10)).toBeNull();
  });
  it("corrige al rango y trunca decimales", () => {
    expect(parsearCantidad("-3", 10)).toBe(0);
    expect(parsearCantidad("99", 10)).toBe(10);
    expect(parsearCantidad("2,7", 10)).toBe(2);
    expect(parsearCantidad("2.7", 10)).toBe(2);
    expect(parsearCantidad("7", null)).toBe(7);
  });
});

describe("estadoRecepcion", () => {
  it("distingue por recibir, recibida y con faltantes", () => {
    expect(estadoRecepcion(registro())).toBe("por-recibir");
    expect(estadoRecepcion(registro({}, { recepcion: { revisadaEn: "2026-11-02T00:00:00Z", diferencias: [] } }))).toBe("recibida");
    const diferencia = { indice: 0, descripcion: "Bebida", facturado: 10, recibido: 8, montoAproximado: null, motivo: "falta" as const };
    expect(estadoRecepcion(registro({}, { recepcion: { revisadaEn: "2026-11-02T00:00:00Z", diferencias: [diferencia] } }))).toBe("con-faltantes");
  });
  it("es null para una boleta", () => {
    expect(estadoRecepcion(registro({ tipoDocumento: "boleta" }))).toBeNull();
  });
});

describe("diasHasta", () => {
  it("cuenta días corridos, también al cruzar el mes", () => {
    expect(diasHasta("2026-12-21", "2026-11-21")).toBe(30);
    expect(diasHasta("2026-03-01", "2026-02-28")).toBe(1);
    expect(diasHasta("2026-11-20", "2026-11-21")).toBe(-1);
    expect(diasHasta("2026-11-21", "2026-11-21")).toBe(0);
  });
});

describe("avisosDe", () => {
  it("cuenta lo por recibir y los pagos urgentes sin copias ni pagadas", () => {
    const vencida = registro({ rutEmisor: "11111111-1", total: 5000 }, { pago: pendiente("2026-11-10") });
    const proxima = registro({ rutEmisor: "22222222-2", total: 7000 }, { pago: pendiente("2026-11-24") });
    const copia = registro({ rutEmisor: "11111111-1", folio: vencida.documento.folio, total: 5000 }, { pago: pendiente("2026-11-10") });
    const boleta = registro({ tipoDocumento: "boleta" });
    const pagada = registro(
      { total: 9000 },
      { pago: { plazoDias: 30, vencimiento: "2026-11-15", pagadoEn: "2026-11-14T00:00:00Z" }, recepcion: { revisadaEn: "2026-11-02T00:00:00Z", diferencias: [] } },
    );
    const avisos = avisosDe([vencida, proxima, copia, boleta, pagada], hoy);
    expect(avisos).toEqual({ porRecibir: 2, pagosUrgentes: 2, vencidas: 1, totalUrgente: 12000 });
  });

  it("una factura contada en su copia no cuenta como por recibir", () => {
    const original = registro({ rutEmisor: "33333333-3", total: 5000 });
    const copia = registro(
      { rutEmisor: "33333333-3", folio: original.documento.folio, total: 5000 },
      { recepcion: { revisadaEn: "2026-11-02T00:00:00Z", diferencias: [] } },
    );
    expect(avisosDe([original, copia], hoy).porRecibir).toBe(0);
  });
});

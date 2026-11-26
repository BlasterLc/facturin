import "fake-indexeddb/auto";
import { cargarPagos, deshacerPago, marcarPagada } from "../../src/features/app/logica/pagos";
import { almacenes, nuevo } from "./datos";

const hoy = "2026-11-26";
const ahora = new Date("2026-11-26T12:00:00.000Z");
const pendiente = { plazoDias: 30, vencimiento: "2026-11-20", pagadoEn: null };

describe("pagos", () => {
  it("agrupa por vencimiento y marca las que no tienen total", async () => {
    const { repositorio } = almacenes();
    await repositorio.guardar(nuevo({}, { pago: pendiente }));
    await repositorio.guardar(nuevo({ folio: "200", total: null }));
    const r = await cargarPagos(repositorio, hoy);
    expect(r.vencidas).toHaveLength(1);
    expect(r.vencidas[0]).toMatchObject({ repetida: false, sinTotal: false, diferencias: [] });
    expect(r.sinPlazo[0].sinTotal).toBe(true);
    expect(r.totalVencido).toBe(11900);
  });

  it("muestra las diferencias de una copia en la factura que representa la deuda", async () => {
    const { repositorio } = almacenes();
    const diferencia = { indice: 0, descripcion: "Bebida 1,5 L", facturado: 10, recibido: 8, motivo: "falta" as const, montoAproximado: 2380 };
    await repositorio.guardar(nuevo({}, { pago: pendiente }));
    await repositorio.guardar(nuevo({ folio: "000100" }, { recepcion: { revisadaEn: ahora.toISOString(), diferencias: [diferencia] } }));
    const r = await cargarPagos(repositorio, hoy);
    expect(r.vencidas[0].diferencias).toEqual([diferencia]);
    expect(r.sinPlazo[0]).toMatchObject({ repetida: true, diferencias: [diferencia] });
  });

  it("marca pagada y deshace sin perder el plazo", async () => {
    const { repositorio } = almacenes();
    const { id } = await repositorio.guardar(nuevo({}, { pago: pendiente }));
    await marcarPagada(id, repositorio, ahora);
    expect((await repositorio.obtener(id))?.pago).toEqual({ ...pendiente, pagadoEn: ahora.toISOString() });
    await deshacerPago(id, repositorio);
    expect((await repositorio.obtener(id))?.pago).toEqual(pendiente);
  });

  it("no marca pagada una factura sin plazo ni inexistente", async () => {
    const { repositorio } = almacenes();
    const { id } = await repositorio.guardar(nuevo());
    await expect(marcarPagada(id, repositorio, ahora)).rejects.toThrow(/plazo/);
    await expect(deshacerPago("no", repositorio)).rejects.toThrow();
  });
});

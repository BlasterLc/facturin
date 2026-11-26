import "fake-indexeddb/auto";
import { confirmarPago, opcionSugerida, resolverSeleccion } from "../../src/features/app/logica/pago";
import { almacenes, nuevo } from "./datos";

const documento = nuevo().documento;
const ahora = new Date("2026-11-26T12:00:00.000Z");

describe("opcionSugerida", () => {
  it.each([
    [{ origen: "ninguno", plazoDias: null, vencimiento: null }, null],
    [{ origen: "proveedor", plazoDias: 30, vencimiento: "2026-12-01" }, 30],
    [{ origen: "condicion", plazoDias: 0, vencimiento: "2026-11-01" }, 0],
    [{ origen: "factura", plazoDias: 42, vencimiento: "2026-12-13" }, "otro"],
    [{ origen: "factura", plazoDias: null, vencimiento: "2026-12-13" }, "otro"],
    [{ origen: "condicion", plazoDias: 45, vencimiento: "2026-12-16" }, "otro"],
  ] as const)("con %p propone %p", (sugerencia, opcion) => {
    expect(opcionSugerida(sugerencia)).toBe(opcion);
  });
});

describe("resolverSeleccion", () => {
  it("calcula el vencimiento desde la emisión", () => {
    expect(resolverSeleccion(documento, { opcion: 30 })).toEqual({
      plazoDias: 30, vencimiento: "2026-12-01", pideFecha: false, ofreceYaPagada: false,
    });
  });

  it("contado ofrece marcarla como pagada", () => {
    expect(resolverSeleccion(documento, { opcion: 0 })).toMatchObject({ plazoDias: 0, vencimiento: "2026-11-01", ofreceYaPagada: true });
  });

  it("otro pide la fecha y deduce los días", () => {
    expect(resolverSeleccion(documento, { opcion: "otro" })).toMatchObject({ vencimiento: null, pideFecha: true });
    expect(resolverSeleccion(documento, { opcion: "otro", fecha: "2026-11-16" })).toMatchObject({ plazoDias: 15, vencimiento: "2026-11-16" });
    expect(resolverSeleccion(documento, { opcion: "otro", fecha: "2026-10-01" })).toMatchObject({ plazoDias: null, vencimiento: "2026-10-01" });
    expect(resolverSeleccion(documento, { opcion: "otro", fecha: "mañana" })).toMatchObject({ vencimiento: null });
  });

  it("sin fecha de emisión pide la fecha también en los plazos fijos", () => {
    const sinFecha = { ...documento, fecha: null };
    expect(resolverSeleccion(sinFecha, { opcion: 30 })).toMatchObject({ plazoDias: 30, vencimiento: null, pideFecha: true });
    expect(resolverSeleccion(sinFecha, { opcion: 30, fecha: "2026-12-05" })).toMatchObject({ plazoDias: 30, vencimiento: "2026-12-05" });
  });
});

describe("confirmarPago", () => {
  const preparar = async () => {
    const a = almacenes();
    const registro = await a.repositorio.guardar(nuevo());
    return { ...a, id: registro.id };
  };

  it("guarda el pago pendiente y recuerda el plazo del proveedor", async () => {
    const { repositorio, plazos, id } = await preparar();
    await confirmarPago(id, { opcion: 60 }, { repositorio, plazos, ahora });
    expect((await repositorio.obtener(id))?.pago).toEqual({ plazoDias: 60, vencimiento: "2026-12-31", pagadoEn: null });
    expect(await plazos.obtenerPlazo("11111111-1")).toBe(60);
  });

  it("contado queda pagado salvo que se desmarque", async () => {
    const { repositorio, plazos, id } = await preparar();
    await confirmarPago(id, { opcion: 0 }, { repositorio, plazos, ahora });
    expect((await repositorio.obtener(id))?.pago?.pagadoEn).toBe(ahora.toISOString());
    await confirmarPago(id, { opcion: 0, yaPagada: false }, { repositorio, plazos, ahora });
    expect((await repositorio.obtener(id))?.pago?.pagadoEn).toBeNull();
  });

  it("otro plazo no se recuerda", async () => {
    const { repositorio, plazos, id } = await preparar();
    await confirmarPago(id, { opcion: "otro", fecha: "2026-11-16" }, { repositorio, plazos, ahora });
    expect(await plazos.obtenerPlazo("11111111-1")).toBeNull();
  });

  it("cambiar el plazo de una factura pagada no la vuelve a deber", async () => {
    const { repositorio, plazos, id } = await preparar();
    await repositorio.actualizar(id, { pago: { plazoDias: 30, vencimiento: "2026-12-01", pagadoEn: "2026-11-10T10:00:00.000Z" } });
    await confirmarPago(id, { opcion: 60 }, { repositorio, plazos, ahora });
    expect((await repositorio.obtener(id))?.pago?.pagadoEn).toBe("2026-11-10T10:00:00.000Z");
  });

  it("rechaza confirmar sin vencimiento o un documento inexistente", async () => {
    const { repositorio, plazos, id } = await preparar();
    await expect(confirmarPago(id, { opcion: "otro" }, { repositorio, plazos, ahora })).rejects.toThrow(/fecha/);
    await expect(confirmarPago("no", { opcion: 30 }, { repositorio, plazos, ahora })).rejects.toThrow();
    expect((await repositorio.obtener(id))?.pago).toBeUndefined();
  });

  it("si no se puede recordar el plazo, el pago queda guardado igual", async () => {
    const { repositorio, plazos, id } = await preparar();
    const falla = { ...plazos, guardarPlazo: () => Promise.reject(new Error("sin espacio")) };
    await confirmarPago(id, { opcion: 30 }, { repositorio, plazos: falla, ahora });
    expect((await repositorio.obtener(id))?.pago?.plazoDias).toBe(30);
  });
});

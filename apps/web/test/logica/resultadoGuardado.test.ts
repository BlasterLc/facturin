import "fake-indexeddb/auto";
import { cargarResultadoGuardado } from "../../src/features/app/logica/resultadoGuardado";
import { almacenes, item, nuevo } from "./datos";

const config = { umbralAlzaPct: 3, margenObjetivoPct: 25 };

async function dosFacturas() {
  const a = almacenes();
  const anterior = await a.repositorio.guardar(nuevo());
  const actual = await a.repositorio.guardar(
    nuevo({ folio: "101", fecha: "2026-11-20", items: [item({ netoLinea: 12000, subtotal: 12000, precioUnitario: 1200 })], neto: 12000, iva: 2280, total: 14280 }),
  );
  return { ...a, anterior, actual };
}

describe("cargarResultadoGuardado", () => {
  it("entrega las alzas contra la factura anterior, sin margen si no hay precio de venta", async () => {
    const { repositorio, precios, anterior, actual } = await dosFacturas();
    const r = await cargarResultadoGuardado(actual.id, { repositorio, precios, config });
    expect(r?.registro.id).toBe(actual.id);
    expect(r?.repetida).toBeNull();
    expect(r?.alertas).toHaveLength(1);
    expect(r?.alertas[0]).toMatchObject({ costoAnterior: 1000, costoNuevo: 1200, variacionPct: 20, documentoAnteriorId: anterior.id, margen: null });
  });

  it("con precio de venta calcula el margen con el objetivo recibido", async () => {
    const { repositorio, precios, actual } = await dosFacturas();
    const clave = (await cargarResultadoGuardado(actual.id, { repositorio, precios, config }))!.alertas[0].clave;
    await precios.guardarPrecio(clave, 1500);
    const r = await cargarResultadoGuardado(actual.id, { repositorio, precios, config });
    expect(r?.alertas[0].margen).toMatchObject({ precioVenta: 1500, precioSugerido: expect.any(Number) });
  });

  it("el margen fijado en el equipo manda sobre el de la configuración", async () => {
    const { repositorio, precios, actual } = await dosFacturas();
    const clave = (await cargarResultadoGuardado(actual.id, { repositorio, precios, config }))!.alertas[0].clave;
    await precios.guardarPrecio(clave, 1500);
    await precios.fijarMargenObjetivo(1);
    const r = await cargarResultadoGuardado(actual.id, { repositorio, precios, config });
    expect(r?.alertas[0].margen?.precioSugerido).toBeNull();
  });

  it("avisa la factura repetida sin contarse a sí misma", async () => {
    const { repositorio, precios } = almacenes();
    const primera = await repositorio.guardar(nuevo());
    expect((await cargarResultadoGuardado(primera.id, { repositorio, precios, config }))?.repetida).toBeNull();
    const copia = await repositorio.guardar(nuevo({ folio: "000100" }));
    expect((await cargarResultadoGuardado(copia.id, { repositorio, precios, config }))?.repetida).toMatchObject({
      regla: "mismo-folio",
      registroId: primera.id,
    });
  });

  it("marca primeraDelProveedor solo si no hay otra factura del mismo emisor", async () => {
    const { repositorio, precios } = almacenes();
    const primera = await repositorio.guardar(nuevo());
    const deOtro = await repositorio.guardar(nuevo({ rutEmisor: "22222222-2", emisor: "Otro SpA", folio: "7" }));
    expect((await cargarResultadoGuardado(primera.id, { repositorio, precios, config }))?.primeraDelProveedor).toBe(true);
    expect((await cargarResultadoGuardado(deOtro.id, { repositorio, precios, config }))?.primeraDelProveedor).toBe(true);
    const segunda = await repositorio.guardar(nuevo({ folio: "101", fecha: "2026-11-20" }));
    expect((await cargarResultadoGuardado(segunda.id, { repositorio, precios, config }))?.primeraDelProveedor).toBe(false);
    expect((await cargarResultadoGuardado(primera.id, { repositorio, precios, config }))?.primeraDelProveedor).toBe(false);
  });

  it("sin rutEmisor no se puede decir que es la primera", async () => {
    const { repositorio, precios } = almacenes();
    const sinRut = await repositorio.guardar(nuevo({ rutEmisor: null }));
    expect((await cargarResultadoGuardado(sinRut.id, { repositorio, precios, config }))?.primeraDelProveedor).toBe(false);
  });

  it("devuelve null si el documento no existe", async () => {
    const { repositorio, precios } = almacenes();
    expect(await cargarResultadoGuardado("no-existe", { repositorio, precios, config })).toBeNull();
  });
});

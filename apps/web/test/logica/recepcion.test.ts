import "fake-indexeddb/auto";
import {
  conteoDesde,
  guardarRecepcion,
  lineasRecepcion,
  marcarLinea,
  recepcionDe,
  totalFaltante,
} from "../../src/features/app/logica/recepcion";
import { almacenes, item, nuevo } from "./datos";

const items = [
  item(),
  item({ descripcion: "Queso a granel", cantidad: 2.5 }),
  item({ descripcion: "Bolsa", cantidad: null, netoLinea: 500 }),
  item({ descripcion: "Devolución", cantidad: -1 }),
];
const ahora = new Date("2026-11-26T12:00:00.000Z");

describe("conteo de la recepción", () => {
  it("parte con todo completo y las líneas negativas no se pueden contar", () => {
    const lineas = lineasRecepcion(items, {});
    expect(lineas.map((l) => [l.indice, l.contable, l.completa, l.recibido])).toEqual([
      [0, true, true, 10],
      [1, true, true, 2.5],
      [2, true, true, 1],
      [3, false, true, -1],
    ]);
    expect(lineas.map((l) => l.sinCantidad)).toEqual([false, false, true, false]);
  });

  it("marca un faltante con su monto aproximado y lo suma", () => {
    const conteo = marcarLinea({}, items, 0, 7, "falta");
    const linea = lineasRecepcion(items, conteo)[0];
    expect(linea).toMatchObject({ completa: false, recibido: 7, motivo: "falta" });
    expect(linea.montoAproximado).toBe(3570);
    expect(totalFaltante(items, conteo)).toBe(3570);
  });

  it("volver a la cantidad completa quita la marca", () => {
    const conteo = marcarLinea(marcarLinea({}, items, 0, 7, "falta"), items, 0, 10, "falta");
    expect(conteo).toEqual({});
  });

  it.each([
    [0, -3, 0],
    [0, 99, undefined],
    [1, 1.25, 1.25],
    [2, 0, 0],
    [2, 5, undefined],
  ])("línea %p con %p recibido queda en %p, sin salirse del rango", (indice, recibido, esperado) => {
    expect(marcarLinea({}, items, indice, recibido, "danado")[indice]?.recibido).toBe(esperado);
  });

  it("ignora una entrada que no es número, una línea inexistente o no contable", () => {
    const base = marcarLinea({}, items, 0, 5, "falta");
    expect(marcarLinea(base, items, 0, Number.NaN, "falta")).toBe(base);
    expect(marcarLinea(base, items, 9, 1, "falta")).toBe(base);
    expect(marcarLinea(base, items, 3, 0, "falta")).toBe(base);
  });

  it("arma la recepción y la recupera para volver a contar", () => {
    const conteo = marcarLinea(marcarLinea({}, items, 2, 0, "falta"), items, 0, 8, "danado");
    const recepcion = recepcionDe(items, conteo, ahora);
    expect(recepcion.revisadaEn).toBe(ahora.toISOString());
    expect(recepcion.diferencias.map((d) => [d.indice, d.recibido, d.motivo])).toEqual([[0, 8, "danado"], [2, 0, "falta"]]);
    expect(conteoDesde(items, recepcion)).toEqual(conteo);
  });

  it("descarta diferencias antiguas de líneas que cambiaron", () => {
    const recepcion = recepcionDe(items, marcarLinea({}, items, 0, 8, "falta"), ahora);
    expect(conteoDesde([item({ descripcion: "Otro producto" })], recepcion)).toEqual({});
    expect(conteoDesde([item({ cantidad: 3 })], recepcion)).toEqual({});
    expect(conteoDesde(items, undefined)).toEqual({});
  });

  it("guarda la recepción en el historial", async () => {
    const { repositorio } = almacenes();
    const registro = await repositorio.guardar(nuevo());
    await guardarRecepcion(registro.id, recepcionDe(items, {}, ahora), repositorio);
    expect((await repositorio.obtener(registro.id))?.recepcion).toEqual({ revisadaEn: ahora.toISOString(), diferencias: [] });
  });
});

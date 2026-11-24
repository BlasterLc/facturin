import "fake-indexeddb/auto";
import { crearRepositorioPrecios } from "../src/data/repositorioPrecios";

let contador = 0;
const crear = () => crearRepositorioPrecios(`precios-${++contador}-${Math.random()}`);

describe("repositorio de precios de venta", () => {
  test("guardar y obtener un precio", async () => {
    const repo = crear();
    const guardado = await repo.guardarPrecio("76.123.456-7|c:a-12", 1490);
    expect(guardado).toMatchObject({ clave: "76.123.456-7|c:a-12", precioVenta: 1490 });
    expect(new Date(guardado.actualizadoEn).toISOString()).toBe(guardado.actualizadoEn);
    expect(await repo.obtenerPrecio("76.123.456-7|c:a-12")).toEqual(guardado);
    expect(await repo.obtenerPrecio("otra")).toBeNull();
  });

  test("guardar dos veces la misma clave deja un solo registro con el último precio", async () => {
    const repo = crear();
    await repo.guardarPrecio("k", 1000);
    await repo.guardarPrecio("k", 1200);
    const todos = await repo.listarPrecios();
    expect(todos).toHaveLength(1);
    expect(todos[0].precioVenta).toBe(1200);
  });

  test.each([0, -5, 10.5, Number.NaN])("rechaza el precio %p", async (precio) => {
    await expect(crear().guardarPrecio("k", precio)).rejects.toThrow();
  });

  test("el margen objetivo parte en null y se puede fijar", async () => {
    const repo = crear();
    expect(await repo.obtenerMargenObjetivo()).toBeNull();
    await repo.fijarMargenObjetivo(30);
    expect(await repo.obtenerMargenObjetivo()).toBe(30);
  });

  test.each([-1, 96, Number.NaN])("rechaza el margen objetivo %p", async (pct) => {
    await expect(crear().fijarMargenObjetivo(pct)).rejects.toThrow();
  });
});

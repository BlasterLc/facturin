import "fake-indexeddb/auto";
import { crearRepositorioPlazos } from "../src/data/repositorioPlazos";
import { crearRepositorioPrecios } from "../src/data/repositorioPrecios";

let contador = 0;
const crear = () => crearRepositorioPlazos(`plazos-${++contador}-${Math.random()}`);

describe("plazo recordado por proveedor", () => {
  test("parte en null, guarda y reemplaza por proveedor", async () => {
    const repo = crear();
    expect(await repo.obtenerPlazo("76123456-7")).toBeNull();
    await repo.guardarPlazo("76123456-7", 30);
    await repo.guardarPlazo("76123456-7", 60);
    await repo.guardarPlazo("12345678-5", 0);
    expect(await repo.obtenerPlazo("76123456-7")).toBe(60);
    expect(await repo.obtenerPlazo("12345678-5")).toBe(0);
  });

  test.each([-1, 1.5, 366, Number.NaN])("rechaza el plazo %p", async (dias) => {
    await expect(crear().guardarPlazo("76123456-7", dias)).rejects.toThrow();
  });

  test("rechaza un RUT vacío", async () => {
    await expect(crear().guardarPlazo("  ", 30)).rejects.toThrow();
  });

  test("no pisa el margen objetivo del mismo almacén", async () => {
    const nombre = `plazos-margen-${Math.random()}`;
    await crearRepositorioPrecios(nombre).fijarMargenObjetivo(30);
    await crearRepositorioPlazos(nombre).guardarPlazo("76123456-7", 30);
    expect(await crearRepositorioPrecios(nombre).obtenerMargenObjetivo()).toBe(30);
  });
});

import "fake-indexeddb/auto";
import { boletaEjemplo } from "../../../packages/core/test/fixtures/documentos";
import { crearRepositorioIndexedDB } from "../src/data/repositorioIndexedDB";
import { crearRepositorioPrecios } from "../src/data/repositorioPrecios";

function crearBaseVersion1(nombre: string): Promise<void> {
  return new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(nombre, 1);
    peticion.onupgradeneeded = () => {
      const almacen = peticion.result.createObjectStore("documentos", { keyPath: "id" });
      almacen.createIndex("creadoEn", "creadoEn");
      almacen.createIndex("orden", "orden");
      almacen.add({
        id: "viejo-1",
        creadoEn: "2026-11-01T10:00:00.000Z",
        documento: boletaEjemplo,
        validacion: { ok: true, errores: [], advertencias: [], sugerencias: [] },
        procedencia: "dispositivo",
        editadoPorUsuario: false,
        orden: 1,
      });
    };
    peticion.onsuccess = () => {
      peticion.result.close();
      resolver();
    };
    peticion.onerror = () => rechazar(peticion.error);
  });
}

test("subir la base a la versión 2 conserva los documentos existentes y agrega los precios", async () => {
  const nombre = `migracion-${Math.random()}`;
  await crearBaseVersion1(nombre);

  const documentos = crearRepositorioIndexedDB(nombre);
  const precios = crearRepositorioPrecios(nombre);

  const lista = await documentos.listar();
  expect(lista.map((r) => r.id)).toEqual(["viejo-1"]);
  expect(await precios.listarPrecios()).toEqual([]);
  await precios.guardarPrecio("k", 1490);
  expect((await documentos.listar()).map((r) => r.id)).toEqual(["viejo-1"]);
});

import { existsSync } from "node:fs";
import { join } from "node:path";
import { cargarEjemplo, EJEMPLOS } from "../../src/features/app/logica/ejemplos";

test("cada ejemplo tiene su imagen publicada", () => {
  expect(EJEMPLOS.map((e) => e.clave)).toEqual(["factura1", "factura2", "boleta"]);
  for (const { ruta } of EJEMPLOS) expect(existsSync(join(__dirname, "../../public", ruta))).toBe(true);
});

test("entrega el ejemplo como un archivo PNG", async () => {
  const pedir = jest.fn(async () => new Response(new Blob(["x"]), { status: 200 }));
  const archivo = await cargarEjemplo(EJEMPLOS[0], pedir);
  expect(pedir).toHaveBeenCalledWith(EJEMPLOS[0].ruta);
  expect(archivo.name).toBe("factura-1.png");
  expect(archivo.type).toBe("image/png");
});

test("falla si la imagen no se puede descargar", async () => {
  await expect(cargarEjemplo(EJEMPLOS[0], async () => new Response("", { status: 404 }))).rejects.toThrow("404");
});

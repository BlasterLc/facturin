import { en } from "../src/features/landing/idiomas/en";
import { es } from "../src/features/landing/idiomas/es";
import { textosPortadaDe } from "../src/features/landing/idiomas";

describe("textos de la portada", () => {
  test("elige el idioma", () => {
    expect(textosPortadaDe("en")).toBe(en);
    expect(textosPortadaDe("es")).toBe(es);
  });
  test("las listas tienen la misma cantidad en ambos idiomas", () => {
    expect(en.problema.items).toHaveLength(es.problema.items.length);
    expect(en.gestion.items).toHaveLength(es.gestion.items.length);
    expect(en.maquetas.revision.productos).toHaveLength(es.maquetas.revision.productos.length);
    expect(en.solucion.foto.puntos).toHaveLength(es.solucion.foto.puntos.length);
  });
  test("ningún texto en inglés quedó igual al español, salvo nombres y cifras", () => {
    const hojas = (o: unknown, ruta = ""): Array<[string, string]> =>
      typeof o === "string" ? [[ruta, o]] : Object.entries(o as object).flatMap(([k, v]) => hojas(v, `${ruta}.${k}`));
    const enHojas = new Map(hojas(en));
    const IGUALES_A_PROPOSITO = [".encabezado.marca", ".maquetas.correccion.iaba", ".maquetas.correccion.total", ".maquetas.revision.total"];
    const iguales = hojas(es).filter(([r, v]) => !IGUALES_A_PROPOSITO.includes(r) && enHojas.get(r) === v && /[a-záéíóú]{4,}/i.test(v));
    expect(iguales.map(([r]) => r)).toEqual([]);
  });
});

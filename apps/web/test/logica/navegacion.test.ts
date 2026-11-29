import { destinoMarca, empiezaDeCeroAlIrAEscanear } from "../../src/features/app/logica/navegacion";
import { crearInstalacion, type VentanaInstalable } from "../../src/lib/instalacion";

test.each(["guardado", "manual", "error"] as const)("ir a Escanear desde la fase %s empieza de cero", (fase) => {
  expect(empiezaDeCeroAlIrAEscanear(fase)).toBe(true);
});

test.each(["inicio", "leyendo", "consentimiento", "revision"] as const)("la fase %s se conserva", (fase) => {
  expect(empiezaDeCeroAlIrAEscanear(fase)).toBe(false);
});

test("en la app instalada la marca lleva a Escanear y en el navegador a la portada", () => {
  expect(destinoMarca(true)).toBe("/inicio");
  expect(destinoMarca(false)).toBe("/");
});

function ventana(opciones: { standalone?: boolean; pantallaSola?: boolean }): VentanaInstalable {
  return Object.assign(new EventTarget(), {
    navigator: { userAgent: "", standalone: opciones.standalone },
    matchMedia: () => ({ matches: opciones.pantallaSola === true }),
  });
}

test("reconoce la app instalada en Chrome y en iPhone", () => {
  expect(crearInstalacion(ventana({ pantallaSola: true })).abiertaComoApp()).toBe(true);
  expect(crearInstalacion(ventana({ standalone: true })).abiertaComoApp()).toBe(true);
});

test("instalarla desde una pestaña no convierte esa pestaña en la app", () => {
  const v = ventana({});
  const instalacion = crearInstalacion(v);
  v.dispatchEvent(new Event("appinstalled"));
  expect(instalacion.abiertaComoApp()).toBe(false);
});

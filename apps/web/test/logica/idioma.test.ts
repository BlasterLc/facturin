import { fijarIdioma, obtenerIdioma, suscribirIdioma } from "../../src/lib/idioma";
import { textosDe } from "../../src/features/app/idiomas";

const forma = (valor: unknown): unknown =>
  valor !== null && typeof valor === "object"
    ? Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, forma(v)]).sort(([a], [b]) => String(a).localeCompare(String(b))))
    : typeof valor;

const textos = (valor: unknown): string[] =>
  typeof valor === "string" ? [valor] : valor !== null && typeof valor === "object" ? Object.values(valor).flatMap(textos) : [];

describe("idiomas", () => {
  it("inglés y español tienen las mismas claves y ningún texto vacío", () => {
    expect(forma(textosDe("en"))).toEqual(forma(textosDe("es")));
    for (const idioma of ["en", "es"] as const) expect(textos(textosDe(idioma)).filter((t) => t.trim() === "")).toEqual([]);
  });

  it("avisa a quien está suscrito cuando cambia, y deja de avisar al soltarse", () => {
    const avisos: string[] = [];
    const soltar = suscribirIdioma(() => avisos.push(obtenerIdioma()));
    fijarIdioma("es");
    soltar();
    fijarIdioma("en");
    expect(avisos).toHaveLength(1);
  });
});

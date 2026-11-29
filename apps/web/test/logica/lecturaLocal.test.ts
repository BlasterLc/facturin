import { en } from "../../src/features/app/idiomas/en";
import { es } from "../../src/features/app/idiomas/es";
import { puedeActivarse, textoNoLeido } from "../../src/features/app/logica/lecturaLocal";
import { textosConsentimiento } from "../../src/features/app/lib/textos";

const sinIa = { tipo: "sin-ia-local" } as const;

describe.each([
  ["en", en],
  ["es", es],
])("avisos cuando la lectura local no está lista (%s)", (_idioma, t) => {
  test("si falta activarla, el permiso no dice que el equipo no puede leer", () => {
    expect(textosConsentimiento(sinIa, t, "falta-activar")).toBe(t.consentimiento.sinActivar);
    expect(t.consentimiento.sinActivar.cuerpo).not.toBe(t.consentimiento.sinIa.cuerpo);
  });

  test("si se está descargando, el permiso lo dice", () => {
    expect(textosConsentimiento(sinIa, t, "descargando")).toBe(t.consentimiento.descargando);
  });

  test.each(["no-disponible", "no-soportado", null] as const)("con estado %s se mantiene el permiso de siempre", (estado) => {
    expect(textosConsentimiento(sinIa, t, estado)).toBe(t.consentimiento.sinIa);
  });

  test("los otros motivos no cambian con el estado", () => {
    expect(textosConsentimiento({ tipo: "lectura-fallida" }, t, "falta-activar")).toBe(t.consentimiento.fallida);
  });

  test("el consejo sobre la foto solo aparece si el equipo sí puede leer", () => {
    expect(textoNoLeido("activa", t)).toBe(t.cierres.noLeidoTexto);
    expect(textoNoLeido("falta-activar", t)).toBe(t.cierres.noLeidoSinActivar);
    expect(textoNoLeido("descargando", t)).toBe(t.cierres.noLeidoDescargando);
    for (const estado of ["no-disponible", "no-soportado", null] as const) {
      expect(textoNoLeido(estado, t)).toBe(t.cierres.noLeidoSinIa);
    }
  });
});

test("solo se ofrece activar cuando falta activarla", () => {
  expect(puedeActivarse("falta-activar")).toBe(true);
  for (const estado of ["activa", "descargando", "no-disponible", "no-soportado", null] as const) {
    expect(puedeActivarse(estado)).toBe(false);
  }
});

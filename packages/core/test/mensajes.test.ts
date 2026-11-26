import { mensajeDe } from "../src/mensajes";
import { en } from "../src/mensajes/en";
import { es } from "../src/mensajes/es";
import { validarDocumento } from "../src/validar";
import type { DocumentoExtraido, Hallazgo } from "../src/tipos";
import { boletaEjemplo, facturaReal } from "./fixtures/documentos";

const hoy = new Date("2026-11-22T00:00:00Z");
const clon = <T>(x: T): T => JSON.parse(JSON.stringify(x));

function hallazgosDeCasosMalos(): Hallazgo[] {
  const casos: DocumentoExtraido[] = [];
  casos.push({ ...clon(facturaReal), neto: 25513, iva: 4186, total: 99, tipoDocumento: "boleta" });
  casos.push({ ...clon(facturaReal), folio: "000", fecha: "2020-13-45", rutEmisor: "12345678-0", items: [] });
  const lineas = clon(facturaReal);
  lineas.items[0] = { ...lineas.items[0], cantidad: 3, precioUnitario: 7, subtotal: 11895, netoLinea: 5, impuestoEspecifico: 1.5 };
  casos.push(lineas);
  const impuestos = clon(facturaReal);
  impuestos.items.forEach((it) => (it.impuestoEspecifico = 1));
  casos.push(impuestos);
  casos.push({ ...clon(facturaReal), total: null, neto: null });
  casos.push({ ...clon(boletaEjemplo), iva: 0 });
  casos.push({ ...clon(boletaEjemplo), iva: 5 });
  return casos.flatMap((c) => {
    const v = validarDocumento(c, { hoy });
    return [...v.errores, ...v.advertencias];
  });
}

describe("catálogo de mensajes", () => {
  it("inglés y español tienen exactamente las mismas claves", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
  });

  it("interpola los datos en ambos idiomas", () => {
    for (const idioma of ["en", "es"] as const) {
      const texto = mensajeDe({ codigo: "IVA_NO_CUADRA", datos: { obtenido: 4186, esperado: 4857 } }, idioma);
      expect(texto).toContain("4186");
      expect(texto).toContain("4857");
      expect(texto).not.toContain("{");
    }
  });

  it("un código desconocido devuelve el propio código", () => {
    expect(mensajeDe({ codigo: "NO_EXISTE" }, "en")).toBe("NO_EXISTE");
  });

  it("incluye las alertas de costos y la sugerencia de neto", () => {
    for (const codigo of ["ALZA_COSTO", "FACTURA_REPETIDA", "SUGERENCIA_NETO"]) {
      expect(en[codigo]).toBeTruthy();
      expect(es[codigo]).toBeTruthy();
    }
  });

  it("todo hallazgo real de la validación tiene mensaje completo en inglés y español", () => {
    const hallazgos = hallazgosDeCasosMalos();
    const codigos = new Set(hallazgos.map((h) => h.codigo));
    for (const esperado of ["IVA_NO_CUADRA", "TOTAL_NO_CUADRA", "SUMA_ITEMS", "TIPO_INCOHERENTE", "FOLIO_SOSPECHOSO", "FECHA_INVALIDA", "RUT_INVALIDO", "SIN_ITEMS", "LINEA_NO_CUADRA", "NETO_LINEA_NO_CUADRA", "MONTO_NO_ENTERO", "IMPUESTO_ESPECIFICO_NO_CUADRA", "CAMPO_OBLIGATORIO", "IVA_EN_CERO"]) {
      expect(codigos).toContain(esperado);
    }
    for (const h of hallazgos) {
      for (const idioma of ["en", "es"] as const) {
        const texto = mensajeDe(h, idioma);
        expect(texto).not.toBe(h.codigo);
        expect(texto).not.toContain("{");
        expect(texto).not.toContain("undefined");
      }
    }
  });
});

describe("errores de lectura", () => {
  it.each(["LECTURA_FALLIDA_NUBE", "LECTURA_SIN_CUPO", "LECTURA_ERROR_INESPERADO"])("%s está en ambos idiomas", (codigo) => {
    expect(mensajeDe({ codigo }, "es")).not.toBe(codigo);
    expect(mensajeDe({ codigo }, "en")).not.toBe(codigo);
    expect(mensajeDe({ codigo }, "en")).not.toBe(mensajeDe({ codigo }, "es"));
  });
});

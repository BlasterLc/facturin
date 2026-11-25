import { mensajeProveedor } from "../../src";
import type { Diferencia, DocumentoExtraido, Recepcion } from "../../src";
import { facturaReal } from "../fixtures/documentos";

const doc = (c: Partial<DocumentoExtraido> = {}): DocumentoExtraido => ({
  ...facturaReal, folio: "1024", fecha: "2026-11-24", ...c,
});
const aceite = (c: Partial<Diferencia> = {}): Diferencia => ({
  indice: 0, descripcion: "Aceite", facturado: 12, recibido: 10, motivo: "falta", montoAproximado: 4784, ...c,
});
const recepcion = (...diferencias: Diferencia[]): Recepcion => ({ revisadaEn: "2026-11-25T12:00:00.000Z", diferencias });

describe("mensaje al proveedor", () => {
  test("en español", () => {
    expect(mensajeProveedor(doc(), recepcion(aceite()), "es")).toBe(
      "Hola. Recibimos la factura N° 1024 del 24-11-2026. Encontramos estas diferencias:\n" +
        "- Aceite: facturaron 12, recibimos bien 10. Faltan: 2 (aprox. $4.784 con IVA)\n" +
        "¿Pueden reponer o enviar la nota de crédito? Gracias.",
    );
  });

  test("en inglés", () => {
    expect(mensajeProveedor(doc(), recepcion(aceite()), "en")).toBe(
      "Hello. We received invoice No. 1024 dated 24-11-2026. We found these differences:\n" +
        "- Aceite: billed 12, received in good condition 10. Missing: 2 (about $4.784 incl. VAT)\n" +
        "Could you replace the items or send a credit note? Thank you.",
    );
  });

  test("una línea por diferencia", () => {
    const texto = mensajeProveedor(doc(), recepcion(aceite(), aceite({ indice: 1, descripcion: "Arroz" })), "es");
    expect(texto.split("\n")).toHaveLength(4);
    expect(texto).toContain("\n- Arroz: facturaron 12");
  });

  test.each([
    ["es", "Dañados: 2"],
    ["en", "Damaged: 2"],
  ] as const)("producto dañado (%s)", (idioma, esperado) => {
    expect(mensajeProveedor(doc(), recepcion(aceite({ motivo: "danado" })), idioma)).toContain(`10. ${esperado} (`);
  });

  test.each([
    ["es", "falta", "- Aceite: no llegó"],
    ["es", "danado", "- Aceite: llegó dañado"],
    ["en", "falta", "- Aceite: did not arrive"],
    ["en", "danado", "- Aceite: arrived damaged"],
  ] as const)("línea sin cantidad (%s, %s)", (idioma, motivo, esperado) => {
    const sinCantidad = aceite({ facturado: null, recibido: 0, motivo, montoAproximado: null });
    expect(mensajeProveedor(doc(), recepcion(sinCantidad), idioma).split("\n")[1]).toBe(esperado);
  });

  test("línea sin cantidad pero con monto lo incluye", () => {
    const sinCantidad = aceite({ facturado: null, recibido: 0, montoAproximado: 1190 });
    expect(mensajeProveedor(doc(), recepcion(sinCantidad), "es").split("\n")[1]).toBe(
      "- Aceite: no llegó (aprox. $1.190 con IVA)",
    );
  });

  test("sin monto se omite el paréntesis", () => {
    expect(mensajeProveedor(doc(), recepcion(aceite({ montoAproximado: null })), "es").split("\n")[1]).toBe(
      "- Aceite: facturaron 12, recibimos bien 10. Faltan: 2",
    );
  });

  test("cantidades con decimales sin restos de coma flotante", () => {
    const kilos = aceite({ facturado: 2.3, recibido: 2.1, montoAproximado: null });
    expect(mensajeProveedor(doc(), recepcion(kilos), "es").split("\n")[1]).toBe(
      "- Aceite: facturaron 2,3, recibimos bien 2,1. Faltan: 0,2",
    );
  });

  test.each([
    ["es", { folio: null }, "Hola. Recibimos su factura del 24-11-2026. Encontramos estas diferencias:"],
    ["en", { folio: null }, "Hello. We received your invoice dated 24-11-2026. We found these differences:"],
    ["es", { fecha: null }, "Hola. Recibimos la factura N° 1024. Encontramos estas diferencias:"],
    ["en", { fecha: null }, "Hello. We received invoice No. 1024. We found these differences:"],
  ] as const)("encabezado sin datos (%s, %p)", (idioma, cambios, esperado) => {
    expect(mensajeProveedor(doc(cambios), recepcion(aceite()), idioma).split("\n")[0]).toBe(esperado);
  });

  test("sin diferencias no hay mensaje", () => {
    expect(mensajeProveedor(doc(), recepcion(), "es")).toBe("");
  });
});

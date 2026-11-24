import { claveProducto, costoUnitario, normalizarDescripcion } from "../../src/costos/producto";
import type { ItemDocumento } from "../../src/tipos";

const item = (extra: Partial<ItemDocumento> = {}): ItemDocumento => ({
  codigo: null,
  descripcion: "Producto",
  cantidad: null,
  precioUnitario: null,
  subtotal: null,
  descuento: null,
  flete: null,
  netoLinea: null,
  impuestoEspecifico: null,
  ...extra,
});

describe("normalizarDescripcion", () => {
  it("pasa a minúsculas, quita puntuación y espacios sobrantes", () => {
    expect(normalizarDescripcion("  ACEITE Maravilla 900 ml. ")).toBe("aceite maravilla 900 ml");
  });
  it("trata igual descripciones que solo difieren en mayúsculas y punto final", () => {
    expect(normalizarDescripcion("Leche Entera 1 L")).toBe(normalizarDescripcion("LECHE ENTERA 1 L."));
  });
  it("quita tildes", () => {
    expect(normalizarDescripcion("Café Molido")).toBe("cafe molido");
  });
});

describe("claveProducto", () => {
  it("usa el código cuando existe", () => {
    expect(claveProducto("76.123.456-7", item({ codigo: "A-12" }))).toBe("76.123.456-7|c:a-12");
  });
  it("usa la descripción normalizada si no hay código o está vacío", () => {
    expect(claveProducto("76.123.456-7", item({ descripcion: "Leche Entera 1 L." }))).toBe("76.123.456-7|d:leche entera 1 l");
    expect(claveProducto("76.123.456-7", item({ codigo: "", descripcion: "Leche" }))).toBe("76.123.456-7|d:leche");
  });
  it("devuelve null sin emisor o sin código ni descripción", () => {
    expect(claveProducto(null, item({ codigo: "A-12" }))).toBeNull();
    expect(claveProducto("76.123.456-7", item({ descripcion: "  " }))).toBeNull();
  });
});

describe("costoUnitario", () => {
  it("divide el neto de la línea por la cantidad", () => {
    expect(costoUnitario(item({ cantidad: 6, netoLinea: 5880 }))).toBe(980);
  });
  it("suma el impuesto específico al costo", () => {
    expect(costoUnitario(item({ cantidad: 6, netoLinea: 5880, impuestoEspecifico: 1080 }))).toBe(1160);
  });
  it("cae al precio unitario si no hay cantidad", () => {
    expect(costoUnitario(item({ cantidad: null, precioUnitario: 980 }))).toBe(980);
  });
  it("el respaldo por precio unitario también suma el impuesto específico por unidad", () => {
    expect(costoUnitario(item({ cantidad: 6, netoLinea: null, precioUnitario: 980, impuestoEspecifico: 1080 }))).toBe(1160);
  });
  it("sin cantidad no puede repartir el impuesto específico: no calcula", () => {
    expect(costoUnitario(item({ cantidad: null, netoLinea: null, precioUnitario: 980, impuestoEspecifico: 1080 }))).toBeNull();
  });
  it("un neto negativo con impuesto específico positivo no da un costo", () => {
    expect(costoUnitario(item({ cantidad: 1, netoLinea: -100, impuestoEspecifico: 500 }))).toBeNull();
  });
  it("no calcula con cantidad 0, neto negativo o sin datos", () => {
    expect(costoUnitario(item({ cantidad: 0, netoLinea: 5880 }))).toBeNull();
    expect(costoUnitario(item({ cantidad: 2, netoLinea: -500 }))).toBeNull();
    expect(costoUnitario(item())).toBeNull();
  });
});

import { claveDeEncabezado, tablaAItems } from "../src/tabla";

const encabezados = [
  "COD", "DESCRIPCIÓN", "CAJ / BOT", "P. UNIT.", "SUB TOTAL", "TASA DESCONTO",
  "MONTO DESCONTO", "FLETE", "NETO", "IMPTO ESPECIF.", "TOTAL", "BRUTO x BOT.",
];
const fila = ["120145", "Coca Cola", "3/00", "3.965", "11.895", "23,60", "2.807", "591", "9.679", "1.636", "13.153", "731"];

describe("tablaAItems", () => {
  it("asigna cada columna a su campo", () => {
    const { items, avisos } = tablaAItems({ encabezados, filas: [fila] });
    expect(avisos).toEqual([]);
    expect(items[0]).toMatchObject({
      codigo: "120145",
      descripcion: "Coca Cola",
      cantidad: 3,
      precioUnitario: 3965,
      subtotal: 11895,
      descuento: 2807,
      flete: 591,
      netoLinea: 9679,
      impuestoEspecifico: 1636,
    });
  });

  it("ignora tasa y total", () => {
    expect(claveDeEncabezado("TASA DESCTO%")).toBeNull();
    expect(claveDeEncabezado("TOTAL")).toBeNull();
  });

  it("avisa de una fila con menos celdas que encabezados", () => {
    const { avisos } = tablaAItems({ encabezados, filas: [fila, ["1", "x"]] });
    expect(avisos.some((a) => a.includes("2"))).toBe(true);
  });

  it("avisa si no se reconoce ningún encabezado", () => {
    const { avisos } = tablaAItems({ encabezados: ["foo", "bar"], filas: [] });
    expect(avisos).toContain("No se reconoció ningún encabezado de columna.");
  });

  it("es insensible a mayúsculas y tildes", () => {
    expect(claveDeEncabezado("Descripción")).toBe("descripcion");
  });

  it("no lanza con entrada malformada", () => {
    expect(() => tablaAItems({} as never)).not.toThrow();
    expect(() => tablaAItems({ encabezados, filas: "x" } as never)).not.toThrow();
    expect(() => tablaAItems({ encabezados, filas: [null] } as never)).not.toThrow();
  });
});

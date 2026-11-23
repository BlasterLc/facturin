import { normalizarDocumento } from "../src/normalizarDocumento";

describe("normalizarDocumento", () => {
  it("items que no es arreglo pasa a []", () => {
    expect(normalizarDocumento({ items: "no es un arreglo" }).items).toEqual([]);
  });

  it("null y undefined no lanzan", () => {
    for (const entrada of [null, undefined]) {
      const doc = normalizarDocumento(entrada);
      expect(doc.tipoDocumento).toBe("otro");
      expect(doc.total).toBeNull();
    }
  });

  it("normaliza el precio unitario con separador de miles", () => {
    const doc = normalizarDocumento({ items: [{ descripcion: "Producto", precioUnitario: "3.965" }] });
    expect(doc.items[0].precioUnitario).toBe(3965);
  });

  it("cadenas vacías pasan a null", () => {
    expect(normalizarDocumento({ folio: "" }).folio).toBeNull();
  });

  it("descarta impuestos adicionales con monto 0 o null y conserva los demás", () => {
    const doc = normalizarDocumento({
      impuestosAdicionales: [
        { nombre: "A", monto: 0 },
        { nombre: "B", monto: null },
        { nombre: "C", monto: 1084 },
      ],
    });
    expect(doc.impuestosAdicionales).toEqual([{ nombre: "C", monto: 1084 }]);
  });

  it("normaliza fecha y RUT", () => {
    const doc = normalizarDocumento({ fecha: "29-07-2024", rutEmisor: "R.U.T.: 12.345.678-5" });
    expect(doc.fecha).toBe("2024-07-29");
    expect(doc.rutEmisor).toBe("12345678-5");
  });

  it("categoría ausente pasa a otro", () => {
    expect(normalizarDocumento({}).categoria).toBe("otro");
  });
});

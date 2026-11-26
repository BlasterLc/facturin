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

  it.each(["N/A", "n/a", " N / A ", "Not available", "Customer name not available", "not found", "none", "null", "unknown", "No disponible", "-", "desconocido", "Desconocida", "receptor desconocido", "Cliente desconocido", "Nombre del cliente no disponible", "Código no especificado", "Sin información", "Unknown customer"])(
    "el texto de relleno %p pasa a null",
    (relleno) => {
      const doc = normalizarDocumento({
        emisor: relleno,
        receptor: relleno,
        folio: relleno,
        rutEmisor: relleno,
        items: [{ codigo: relleno, descripcion: relleno }],
      });
      expect(doc).toMatchObject({ emisor: null, receptor: null, folio: null, rutEmisor: null });
      expect(doc.items[0]).toMatchObject({ codigo: null, descripcion: "" });
    },
  );

  it.each(["receptor", "Receptor:", "Customer name", "customer"])("un receptor que repite el nombre del campo (%p) pasa a null", (eco) => {
    expect(normalizarDocumento({ receptor: eco }).receptor).toBeNull();
  });

  it("conserva textos reales que se parecen a un relleno", () => {
    const doc = normalizarDocumento({
      emisor: "El Desconocido SpA",
      receptor: "Nadia Nuñez",
      folio: "0",
      items: [{ codigo: "NA-120", descripcion: "Bebida sin azúcar, no aplica descuento" }],
    });
    expect(doc).toMatchObject({ emisor: "El Desconocido SpA", receptor: "Nadia Nuñez", folio: "0" });
    expect(doc.items[0]).toMatchObject({ codigo: "NA-120", descripcion: "Bebida sin azúcar, no aplica descuento" });
  });

  it("categoría ausente pasa a otro", () => {
    expect(normalizarDocumento({}).categoria).toBe("otro");
  });

  it.each([
    ["factura", "factura"],
    ["Factura", "factura"],
    [" BOLETA ", "boleta"],
    ["otro", "otro"],
    ["invoice", "otro"],
    ["", "otro"],
    [42, "otro"],
    [null, "otro"],
    [{ tipo: "factura" }, "otro"],
  ])("tipoDocumento %p pasa a %p", (entrada, esperado) => {
    expect(normalizarDocumento({ tipoDocumento: entrada }).tipoDocumento).toBe(esperado);
  });

  it.each([
    ["alimentacion", "alimentacion"],
    ["Transporte", "transporte"],
    [" OFICINA ", "oficina"],
    ["servicios", "servicios"],
    ["comida", "otro"],
    ["", "otro"],
    [42, "otro"],
    [undefined, "otro"],
  ])("categoria %p pasa a %p", (entrada, esperado) => {
    expect(normalizarDocumento({ categoria: entrada }).categoria).toBe(esperado);
  });
});

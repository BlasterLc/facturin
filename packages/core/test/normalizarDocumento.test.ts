import { normalizarDocumento } from "../src/normalizarDocumento";
import { validarDocumento } from "../src/validar";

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

  it.each(["IVA", "iva", " I.V.A. ", "IVA 19%", "IVA (19%)", "IVA 19 %:"])(
    "quita %p de los otros impuestos cuando repite el monto del IVA",
    (nombre) => {
      const doc = normalizarDocumento({
        iva: 4790,
        impuestosAdicionales: [{ nombre, monto: "4.790" }, { nombre: "IABA 10%", monto: 1084 }],
      });
      expect(doc.iva).toBe(4790);
      expect(doc.impuestosAdicionales).toEqual([{ nombre: "IABA 10%", monto: 1084 }]);
    },
  );

  it("conserva un impuesto llamado IVA con otro monto, o uno distinto con el mismo monto", () => {
    const impuestos = [
      { nombre: "IVA", monto: 2382 },
      { nombre: "IABA 18%", monto: 1084 },
      { nombre: "IVA retenido", monto: 1084 },
    ];
    expect(normalizarDocumento({ iva: 1084, impuestosAdicionales: impuestos }).impuestosAdicionales).toEqual(impuestos);
  });

  it("en una boleta con IVA, un neto igual al total queda vacío", () => {
    expect(normalizarDocumento({ tipoDocumento: "boleta", neto: 30000, iva: 4790, total: "30.000" }).neto).toBeNull();
  });

  it.each([
    ["una factura", { tipoDocumento: "factura", neto: 30000, iva: 4790, total: 30000 }, 30000],
    ["una boleta con neto distinto del total", { tipoDocumento: "boleta", neto: 25210, iva: 4790, total: 30000 }, 25210],
    ["una boleta sin IVA", { tipoDocumento: "boleta", neto: 30000, iva: 0, total: 30000 }, 30000],
  ])("conserva el neto de %s", (_n, crudo, esperado) => {
    expect(normalizarDocumento(crudo).neto).toBe(esperado);
  });

  it("una boleta leída con el total como neto y el IVA repetido se valida como boleta", () => {
    const doc = normalizarDocumento({
      tipoDocumento: "boleta",
      emisor: "RAZON SOCIAL PRUEBA",
      rutEmisor: "12.345.678-5",
      folio: "12345678901",
      fecha: "07/05/2020",
      items: [{ descripcion: "EJEMPLO CON DETALLE", cantidad: 2, precioUnitario: 15000, subtotal: 30000 }],
      neto: 30000,
      iva: 4790,
      impuestosAdicionales: [{ nombre: "IVA", monto: 4790 }],
      total: 30000,
    });
    const validacion = validarDocumento(doc, { hoy: new Date("2026-11-25T00:00:00Z") });
    expect(validacion.errores).toEqual([]);
    expect(validacion.advertencias).toEqual([]);
  });

  // Lectura real de Gemma 4: tomó el total impreso (con IVA incluido) como neto y le sumó el IVA otra vez.
  const boletaConIvaSumado = {
    tipoDocumento: "boleta",
    rutEmisor: "12.345.678-5",
    folio: "12345678901",
    fecha: "07/05/2020",
    items: [{ descripcion: "EJEMPLO CON DETALLE", cantidad: 2, precioUnitario: 15000, subtotal: 30000 }],
    neto: 30000,
    iva: 4790,
    total: 34790,
  };

  it("una boleta a la que se sumó el IVA al total recupera el total impreso y queda sin neto", () => {
    const doc = normalizarDocumento(boletaConIvaSumado);
    expect(doc).toMatchObject({ total: 30000, neto: null, iva: 4790 });
    const validacion = validarDocumento(doc, { hoy: new Date("2026-11-26T00:00:00Z") });
    expect(validacion.errores).toEqual([]);
    expect(validacion.advertencias).toEqual([]);
  });

  it("admite un peso de redondeo en el IVA incluido y los otros montos en cero", () => {
    const doc = normalizarDocumento({ ...boletaConIvaSumado, iva: 4789, total: 34789, exento: 0, depositoEnvases: 0 });
    expect(doc).toMatchObject({ total: 30000, neto: null });
  });

  const item = boletaConIvaSumado.items[0];

  it.each([
    ["no es boleta", { tipoDocumento: "factura" }],
    ["los ítems no suman el neto", { items: [{ ...item, subtotal: 29000 }] }],
    ["no hay ítems", { items: [] }],
    ["a un ítem le falta el subtotal", { items: [item, { descripcion: "Otro" }] }],
    ["el IVA es el 19% de un neto sin IVA", { iva: 5700, total: 35700 }],
    ["el total no es neto más IVA", { total: 34800 }],
    ["hay otro impuesto", { impuestosAdicionales: [{ nombre: "IABA 10%", monto: 100 }] }],
    ["hay monto exento", { exento: 100 }],
    ["hay depósito de envases", { depositoEnvases: 100 }],
  ])("no corrige el total si %s", (_n, cambio) => {
    const crudo: Record<string, unknown> = { ...boletaConIvaSumado, ...cambio };
    expect(normalizarDocumento(crudo)).toMatchObject({ total: crudo.total, neto: 30000 });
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

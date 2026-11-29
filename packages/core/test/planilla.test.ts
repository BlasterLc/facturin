import { armarPlanilla, type CeldaPlanilla, type HojaPlanilla } from "../src/planilla";
import type { DocumentoExtraido, ItemDocumento, Recepcion, RegistroDocumento } from "../src/tipos";
import { boletaEjemplo, facturaReal } from "./fixtures/documentos";

const validacionOk = { ok: true, errores: [], advertencias: [], sugerencias: [] };

function registro(
  documento: DocumentoExtraido = facturaReal,
  extra: Partial<RegistroDocumento> = {},
): RegistroDocumento {
  return {
    id: "r1",
    creadoEn: "2026-11-20T10:00:00.000Z",
    documento,
    validacion: validacionOk,
    procedencia: "dispositivo",
    editadoPorUsuario: false,
    ...extra,
  };
}

const conDocumento = (cambios: Partial<DocumentoExtraido>) => registro({ ...facturaReal, ...cambios });

const conItem = (cambios: Partial<ItemDocumento>) => conDocumento({ items: [{ ...facturaReal.items[0], ...cambios }] });

function hoja(registros: RegistroDocumento[], nombre: "Documentos" | "Productos"): HojaPlanilla {
  const encontrada = armarPlanilla(registros).find((h) => h.nombre === nombre);
  if (!encontrada) throw new Error(`No está la hoja ${nombre}`);
  return encontrada;
}

/** La celda de la columna `titulo` en la fila `n` (la primera fila de datos es 0). */
function celda(h: HojaPlanilla, titulo: string, n = 0): CeldaPlanilla {
  const i = h.columnas.findIndex((c) => c.titulo === titulo);
  if (i < 0) throw new Error(`No está la columna ${titulo}`);
  return h.filas[n][i];
}

const documento = (r: RegistroDocumento, titulo: string) => celda(hoja([r], "Documentos"), titulo);
const producto = (r: RegistroDocumento, titulo: string) => celda(hoja([r], "Productos"), titulo);

const texto = (valor: string): CeldaPlanilla => ({ tipo: "texto", valor });
const monto = (valor: number): CeldaPlanilla => ({ tipo: "monto", valor });
const numero = (valor: number): CeldaPlanilla => ({ tipo: "numero", valor });
const fecha = (valor: string): CeldaPlanilla => ({ tipo: "fecha", valor });

describe("armarPlanilla: estructura", () => {
  it("arma las hojas Documentos y Productos, en ese orden", () => {
    expect(armarPlanilla([registro()]).map((h) => h.nombre)).toEqual(["Documentos", "Productos"]);
  });

  it("usa encabezados legibles en español", () => {
    expect(hoja([], "Documentos").columnas.map((c) => c.titulo)).toEqual([
      "Fecha", "Proveedor", "RUT", "Tipo", "Folio", "Neto", "IVA", "Exento", "Envases", "Otros impuestos", "Total",
      "Revisión", "Recepción", "Pago", "Vence", "Pagada el", "Aviso",
    ]);
    expect(hoja([], "Productos").columnas.map((c) => c.titulo)).toEqual([
      "Fecha", "Proveedor", "Folio", "Código", "Producto", "Cantidad", "Precio unitario", "Subtotal", "Descuento",
      "Flete", "Neto línea", "Impuesto específico",
    ]);
  });

  it("cada columna tiene un ancho y cada fila tantas celdas como columnas", () => {
    const hojas = armarPlanilla([registro(), registro(boletaEjemplo, { id: "r2" })]);
    expect(hojas).toHaveLength(2);
    for (const h of hojas) {
      expect(h.columnas.every((c) => c.ancho > 0)).toBe(true);
      expect(h.filas.every((f) => f.length === h.columnas.length)).toBe(true);
    }
  });

  it("sin registros deja las hojas solo con encabezados", () => {
    expect(armarPlanilla([]).map((h) => h.filas)).toEqual([[], []]);
  });
});

describe("armarPlanilla: hoja Documentos", () => {
  it("escribe una fila por documento, en el orden recibido", () => {
    const h = hoja([registro(), registro(boletaEjemplo, { id: "r2" })], "Documentos");
    expect(h.filas).toHaveLength(2);
    expect(celda(h, "Proveedor", 0)).toEqual(texto("Distribuidora Ejemplo SpA"));
    expect(celda(h, "Proveedor", 1)).toEqual(texto("Comercio Ejemplo"));
    expect(celda(h, "Total", 0)).toEqual(monto(33945));
    expect(celda(h, "Total", 1)).toEqual(monto(30000));
  });

  it("escribe fecha como fecha, folio y RUT como texto y montos como montos", () => {
    const r = registro();
    expect(documento(r, "Fecha")).toEqual(fecha("2024-07-29"));
    expect(documento(r, "Folio")).toEqual(texto("000123456"));
    expect(documento(r, "RUT")).toEqual(texto("12345678-5"));
    expect(documento(r, "Tipo")).toEqual(texto("Factura"));
    expect(documento(r, "Neto")).toEqual(monto(25613));
    expect(documento(r, "IVA")).toEqual(monto(4866));
  });

  it("nombra los tipos boleta y otro", () => {
    expect(documento(registro(boletaEjemplo), "Tipo")).toEqual(texto("Boleta"));
    expect(documento(conDocumento({ tipoDocumento: "otro" }), "Tipo")).toEqual(texto("Otro"));
  });

  it("deja vacío lo que falta, nunca en cero", () => {
    const r = conDocumento({
      fecha: null, emisor: null, rutEmisor: null, folio: null, neto: null, iva: null, exento: null,
      depositoEnvases: null, impuestosAdicionales: [], total: null,
    });
    for (const titulo of ["Fecha", "Proveedor", "RUT", "Folio", "Neto", "IVA", "Exento", "Envases", "Otros impuestos", "Total"]) {
      expect([titulo, documento(r, titulo)]).toEqual([titulo, null]);
    }
  });

  it("conserva un monto que es cero de verdad y los negativos", () => {
    expect(documento(conDocumento({ exento: 0 }), "Exento")).toEqual(monto(0));
    expect(documento(conDocumento({ total: -500 }), "Total")).toEqual(monto(-500));
  });

  it("suma los impuestos adicionales en Otros impuestos", () => {
    expect(documento(registro(), "Otros impuestos")).toEqual(monto(3466));
  });

  it("deja vacío un monto que no es un número finito", () => {
    expect(documento(conDocumento({ total: Number.NaN }), "Total")).toBeNull();
    expect(documento(conDocumento({ neto: Number.POSITIVE_INFINITY }), "Neto")).toBeNull();
  });

  it("escribe como texto una fecha que no existe o que la planilla no puede representar", () => {
    for (const mala of ["2026-02-30", "29/07/2024", "1899-12-31", "0024-07-29"]) {
      expect(documento(conDocumento({ fecha: mala }), "Fecha")).toEqual(texto(mala));
    }
    expect(documento(conDocumento({ fecha: "1900-03-01" }), "Fecha")).toEqual(fecha("1900-03-01"));
  });

  it("indica el resultado de la revisión", () => {
    const hallazgo = { codigo: "X", mensaje: "x" };
    const con = (errores: boolean, advertencias: boolean) =>
      registro(facturaReal, {
        validacion: { ...validacionOk, errores: errores ? [hallazgo] : [], advertencias: advertencias ? [hallazgo] : [] },
      });
    expect(documento(con(false, false), "Revisión")).toEqual(texto("Cuadra"));
    expect(documento(con(false, true), "Revisión")).toEqual(texto("Revisar"));
    expect(documento(con(true, true), "Revisión")).toEqual(texto("No cuadra"));
  });

  it("indica el estado de la recepción de una factura", () => {
    const recepcion = (diferencias: Recepcion["diferencias"]): Recepcion => ({ revisadaEn: "2026-11-20T12:00:00.000Z", diferencias });
    const faltante = { indice: 0, descripcion: "Producto A", facturado: 1, recibido: 0, motivo: "falta" as const, montoAproximado: 100 };
    expect(documento(registro(), "Recepción")).toEqual(texto("Por recibir"));
    expect(documento(registro(facturaReal, { recepcion: recepcion([]) }), "Recepción")).toEqual(texto("Recibida"));
    expect(documento(registro(facturaReal, { recepcion: recepcion([faltante]) }), "Recepción")).toEqual(texto("Con faltantes"));
  });

  it("una factura sin pago queda sin plazo y sin fechas de pago, aunque imprima un vencimiento", () => {
    const r = conDocumento({ fechaVencimiento: "2024-08-28" });
    expect(documento(r, "Pago")).toEqual(texto("Sin plazo"));
    expect(documento(r, "Vence")).toBeNull();
    expect(documento(r, "Pagada el")).toBeNull();
  });

  it("una factura por pagar muestra cuándo vence", () => {
    const r = registro(facturaReal, { pago: { plazoDias: 30, vencimiento: "2024-08-28", pagadoEn: null } });
    expect(documento(r, "Pago")).toEqual(texto("Por pagar"));
    expect(documento(r, "Vence")).toEqual(fecha("2024-08-28"));
    expect(documento(r, "Pagada el")).toBeNull();
  });

  it("una factura pagada muestra el día en que se pagó según el reloj del equipo", () => {
    const cuando = new Date(2026, 10, 24, 23, 30);
    const r = registro(facturaReal, { pago: { plazoDias: 0, vencimiento: "2026-11-24", pagadoEn: cuando.toISOString() } });
    expect(documento(r, "Pago")).toEqual(texto("Pagada"));
    expect(documento(r, "Pagada el")).toEqual(fecha("2026-11-24"));
  });

  it("acepta una fecha de pago sin hora sin correrla de día", () => {
    const r = registro(facturaReal, { pago: { plazoDias: 0, vencimiento: "2026-11-24", pagadoEn: "2026-11-24" } });
    expect(documento(r, "Pagada el")).toEqual(fecha("2026-11-24"));
  });

  it("boletas y otros documentos no llevan recepción ni pago", () => {
    for (const tipoDocumento of ["boleta", "otro"] as const) {
      const r = conDocumento({ tipoDocumento });
      for (const titulo of ["Recepción", "Pago", "Vence", "Pagada el", "Aviso"]) {
        expect([titulo, documento(r, titulo)]).toEqual([titulo, null]);
      }
    }
  });

  it("marca como posible repetida la copia que Pagos no suma", () => {
    const original = registro(facturaReal, { id: "a", creadoEn: "2026-11-20T10:00:00.000Z" });
    const copia = registro({ ...facturaReal, folio: "123456" }, { id: "b", creadoEn: "2026-11-21T10:00:00.000Z" });
    const otra = registro({ ...facturaReal, folio: "999" }, { id: "c" });
    const h = hoja([copia, original, otra], "Documentos");
    expect(celda(h, "Aviso", 0)).toEqual(texto("Posible repetida"));
    expect(celda(h, "Aviso", 1)).toBeNull();
    expect(celda(h, "Aviso", 2)).toBeNull();
  });

  it("entre copias, la pagada es la que cuenta", () => {
    const sinPago = registro(facturaReal, { id: "a", creadoEn: "2026-11-20T10:00:00.000Z" });
    const pagada = registro(facturaReal, {
      id: "b",
      creadoEn: "2026-11-21T10:00:00.000Z",
      pago: { plazoDias: 0, vencimiento: "2026-11-21", pagadoEn: "2026-11-21T10:00:00.000Z" },
    });
    const h = hoja([sinPago, pagada], "Documentos");
    expect(celda(h, "Aviso", 0)).toEqual(texto("Posible repetida"));
    expect(celda(h, "Aviso", 1)).toBeNull();
  });
});

describe("armarPlanilla: hoja Productos", () => {
  it("escribe una fila por línea, con los datos que identifican su documento", () => {
    const h = hoja([registro()], "Productos");
    expect(h.filas).toHaveLength(6);
    expect(celda(h, "Producto", 5)).toEqual(texto("Producto F"));
    expect(celda(h, "Fecha", 5)).toEqual(fecha("2024-07-29"));
    expect(celda(h, "Proveedor", 5)).toEqual(texto("Distribuidora Ejemplo SpA"));
    expect(celda(h, "Folio", 5)).toEqual(texto("000123456"));
  });

  it("no repite los totales del documento", () => {
    const titulos = hoja([registro()], "Productos").columnas.map((c) => c.titulo);
    expect(titulos).not.toContain("Total");
    expect(titulos).not.toContain("IVA");
  });

  it("un documento sin líneas no agrega filas", () => {
    expect(hoja([conDocumento({ items: [] })], "Productos").filas).toEqual([]);
  });

  it("escribe el código como texto, la cantidad como número y los valores como montos", () => {
    const r = conItem({ codigo: "00742", cantidad: 1.5, impuestoEspecifico: 120 });
    expect(producto(r, "Código")).toEqual(texto("00742"));
    expect(producto(r, "Cantidad")).toEqual(numero(1.5));
    expect(producto(r, "Precio unitario")).toEqual(monto(11895));
    expect(producto(r, "Subtotal")).toEqual(monto(11895));
    expect(producto(r, "Descuento")).toEqual(monto(2807));
    expect(producto(r, "Flete")).toEqual(monto(591));
    expect(producto(r, "Neto línea")).toEqual(monto(9679));
    expect(producto(r, "Impuesto específico")).toEqual(monto(120));
  });

  it("deja vacíos el código, la cantidad y los montos que faltan", () => {
    const r = conItem({
      codigo: null, descripcion: "", cantidad: null, precioUnitario: null, subtotal: null, descuento: null, flete: null,
      netoLinea: null, impuestoEspecifico: null,
    });
    for (const titulo of hoja([r], "Productos").columnas.slice(3).map((c) => c.titulo)) {
      expect([titulo, producto(r, titulo)]).toEqual([titulo, null]);
    }
  });
});

describe("armarPlanilla: textos", () => {
  it("deja un texto que parece fórmula como texto y sin alterarlo", () => {
    for (const valor of ['=HYPERLINK("http://x")', "+1", "-2", "@SUM(A1)", " =1+1"]) {
      expect(producto(conItem({ descripcion: valor }), "Producto")).toEqual(texto(valor));
    }
    expect(documento(conDocumento({ emisor: "=emisor" }), "Proveedor")).toEqual(texto("=emisor"));
    expect(documento(conDocumento({ folio: "=1+1" }), "Folio")).toEqual(texto("=1+1"));
  });

  it("recorta un texto al límite de una celda de Excel", () => {
    expect(producto(conItem({ descripcion: "a".repeat(40000) }), "Producto")).toEqual(texto("a".repeat(32767)));
  });

  it("al recortar no parte un carácter en dos", () => {
    const descripcion = "a".repeat(32766) + "😀";
    expect(producto(conItem({ descripcion }), "Producto")).toEqual(texto("a".repeat(32766)));
  });
});

describe("armarPlanilla en inglés", () => {
  const completo = registro(
    { ...facturaReal, items: [facturaReal.items[0]] },
    { recepcion: { revisadaEn: "2026-11-20T10:00:00.000Z", diferencias: [] }, pago: { plazoDias: 30, vencimiento: "2026-12-20", pagadoEn: null } },
  );

  it("traduce hojas y encabezados", () => {
    const hojas = armarPlanilla([], "en");
    expect(hojas.map((h) => h.nombre)).toEqual(["Documents", "Products"]);
    expect(hojas[0].columnas.map((c) => c.titulo)).toEqual([
      "Date", "Supplier", "Tax ID (RUT)", "Type", "Number", "Net", "VAT", "Exempt", "Deposits", "Other taxes", "Total",
      "Check", "Delivery", "Payment", "Due", "Paid on", "Notice",
    ]);
    expect(hojas[1].columnas.map((c) => c.titulo)).toEqual([
      "Date", "Supplier", "Number", "Code", "Product", "Quantity", "Unit price", "Subtotal", "Discount",
      "Freight", "Line net", "Specific tax",
    ]);
  });

  it("traduce los valores que escribe la app y deja intactos los del documento", () => {
    const [documentos] = armarPlanilla([completo, registro(facturaReal, { id: "r2", creadoEn: "2026-11-21T10:00:00.000Z" })], "en");
    const valor = (titulo: string, n: number) => documentos.filas[n][documentos.columnas.findIndex((c) => c.titulo === titulo)];
    expect(valor("Type", 0)).toEqual(texto("Invoice"));
    expect(valor("Check", 0)).toEqual(texto("Adds up"));
    expect(valor("Delivery", 0)).toEqual(texto("Received"));
    expect(valor("Payment", 0)).toEqual(texto("To pay"));
    expect(valor("Notice", 1)).toEqual(texto("Possible duplicate"));
    expect(valor("Supplier", 0)).toEqual(texto(facturaReal.emisor!));
  });

  it("cubre los demás estados", () => {
    const error = { ok: false, errores: [{ codigo: "X", mensaje: "x" }], advertencias: [], sugerencias: [] };
    const aviso = { ok: true, errores: [], advertencias: [{ codigo: "X", mensaje: "x" }], sugerencias: [] };
    const diferencia = { indice: 0, descripcion: "d", facturado: 1, recibido: 0, motivo: "falta" as const, montoAproximado: null };
    const [documentos] = armarPlanilla(
      [
        registro({ ...facturaReal, folio: "1" }, { id: "a", validacion: error }),
        registro({ ...facturaReal, folio: "2" }, { id: "b", validacion: aviso, recepcion: { revisadaEn: "x", diferencias: [diferencia] }, pago: { plazoDias: 0, vencimiento: "2026-11-01", pagadoEn: "2026-11-01" } }),
        registro(boletaEjemplo, { id: "c" }),
        registro({ ...facturaReal, tipoDocumento: "otro", folio: "4" }, { id: "d" }),
      ],
      "en",
    );
    const columna = (titulo: string) => documentos.filas.map((f) => (f[documentos.columnas.findIndex((c) => c.titulo === titulo)] as { valor: string } | null)?.valor ?? null);
    expect(columna("Check")).toEqual(["Does not add up", "Review", "Adds up", "Adds up"]);
    expect(columna("Delivery")).toEqual(["Pending", "With shortages", null, null]);
    expect(columna("Payment")).toEqual(["No due date", "Paid", null, null]);
    expect(columna("Type")).toEqual(["Invoice", "Invoice", "Receipt", "Other"]);
  });
});

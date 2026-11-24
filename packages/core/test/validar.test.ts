import { validarDocumento } from "../src/validar";
import type { DocumentoExtraido } from "../src/tipos";
import { facturaReal, boletaEjemplo } from "./fixtures/documentos";

const hoy = new Date("2026-11-22T00:00:00Z");
const validar = (d: DocumentoExtraido) => validarDocumento(d, { hoy });
const codigos = (hs: { codigo: string }[]) => hs.map((h) => h.codigo);
const clon = <T>(x: T): T => JSON.parse(JSON.stringify(x));

describe("validarDocumento", () => {
  it("factura real cuadra sin hallazgos", () => {
    const v = validar(facturaReal);
    expect(v.ok).toBe(true);
    expect(v.errores).toEqual([]);
    expect(v.advertencias).toEqual([]);
    expect(v.sugerencias).toEqual([]);
  });

  it("boleta cuadra; con neto 0 no es incoherente", () => {
    expect(validar(boletaEjemplo).ok).toBe(true);
    const v = validar({ ...boletaEjemplo, neto: 0 });
    expect(v.ok).toBe(true);
    expect(codigos(v.advertencias)).not.toContain("TIPO_INCOHERENTE");
  });

  it("neto, IVA y tipo inconsistentes", () => {
    const v = validar({ ...facturaReal, neto: 25513, iva: 4186, total: 33945, tipoDocumento: "boleta" });
    expect(codigos(v.errores)).toEqual(expect.arrayContaining(["SUMA_ITEMS", "IVA_NO_CUADRA", "TOTAL_NO_CUADRA"]));
    expect(codigos(v.advertencias)).toContain("TIPO_INCOHERENTE");
    const campo = (c: string) => [...v.errores, ...v.advertencias].find((h) => h.codigo === c)?.campo;
    expect(campo("SUMA_ITEMS")).toBe("neto");
    expect(campo("IVA_NO_CUADRA")).toBe("iva");
    expect(campo("TOTAL_NO_CUADRA")).toBe("total");
    expect(campo("TIPO_INCOHERENTE")).toBe("tipoDocumento");
  });

  it("IVA con diferencia de 1 sigue ok", () => {
    expect(validar({ ...facturaReal, iva: 4865, total: 33944 }).ok).toBe(true);
    expect(validar({ ...facturaReal, iva: 4865 }).ok).toBe(true);
  });

  it("RUT con dígito verificador inválido", () => {
    const v = validar({ ...facturaReal, rutEmisor: "77.272.423-F" });
    expect(codigos(v.errores)).toContain("RUT_INVALIDO");
  });

  it("monto no entero en un ítem", () => {
    const d = clon(facturaReal);
    d.items[0].precioUnitario = 3.965;
    const e = validar(d).errores.find((h) => h.codigo === "MONTO_NO_ENTERO");
    expect(e?.campo).toBe("items[0].precioUnitario");
  });

  it("fechas inválidas", () => {
    for (const fecha of ["2026-11-29", null, "1999-01-01"]) {
      const v = validar({ ...facturaReal, fecha });
      const e = v.errores.find((h) => h.codigo === "FECHA_INVALIDA");
      expect(e?.campo).toBe("fecha");
    }
  });

  it.each(["2024-13-45", "2024-02-30", "abc", "", "29-07-2024", "2024-07-29T10:00:00Z"])(
    "una fecha ilegible o no ISO (%p) es FECHA_INVALIDA",
    (fecha) => {
      const v = validar({ ...facturaReal, fecha });
      const e = v.errores.find((h) => h.codigo === "FECHA_INVALIDA");
      expect(e).toEqual({ codigo: "FECHA_INVALIDA", campo: "fecha", mensaje: "La fecha no es válida." });
      expect(v.ok).toBe(false);
    },
  );

  it("una fecha ISO válida y en rango no levanta FECHA_INVALIDA", () => {
    for (const fecha of ["2024-02-29", "2000-01-01", "2026-11-23"]) {
      expect(codigos(validar({ ...facturaReal, fecha }).errores)).not.toContain("FECHA_INVALIDA");
    }
  });

  it("SIN_ITEMS en factura, no en boleta", () => {
    const f = validar({ ...facturaReal, items: [] });
    expect(f.errores.find((h) => h.codigo === "SIN_ITEMS")?.campo).toBe("items");
    expect(codigos(validar({ ...boletaEjemplo, items: [] }).errores)).not.toContain("SIN_ITEMS");
  });

  it("IVA de boleta incorrecto", () => {
    const v = validar({ ...boletaEjemplo, iva: 5790 });
    expect(v.errores.find((h) => h.codigo === "IVA_NO_CUADRA")?.campo).toBe("iva");
  });

  it("IVA en cero en una boleta con total positivo es advertencia, no error", () => {
    const v = validar({ ...boletaEjemplo, iva: 0 });
    expect(codigos(v.errores)).not.toContain("IVA_NO_CUADRA");
    expect(v.ok).toBe(true);
    const a = v.advertencias.find((h) => h.codigo === "IVA_EN_CERO");
    expect(a?.campo).toBe("iva");
    expect(a?.obtenido).toBe(0);
  });

  it("IVA en cero con total en cero no genera avisos de IVA", () => {
    const v = validar({ ...boletaEjemplo, iva: 0, total: 0, items: [] });
    expect(codigos(v.errores)).not.toContain("IVA_NO_CUADRA");
    expect(codigos(v.advertencias)).not.toContain("IVA_EN_CERO");
  });

  it("IVA de boleta distinto de cero y equivocado sigue siendo error", () => {
    const v = validar({ ...boletaEjemplo, iva: 100 });
    expect(codigos(v.errores)).toContain("IVA_NO_CUADRA");
    expect(codigos(v.advertencias)).not.toContain("IVA_EN_CERO");
  });

  it("IVA en cero en una factura sigue siendo error", () => {
    const v = validar({ ...facturaReal, iva: 0 });
    expect(codigos(v.errores)).toContain("IVA_NO_CUADRA");
    expect(codigos(v.advertencias)).not.toContain("IVA_EN_CERO");
  });

  it("suma de ítems de boleta apunta a total", () => {
    const d = clon(boletaEjemplo);
    d.items[0].subtotal = 20000;
    expect(validar(d).errores.find((h) => h.codigo === "SUMA_ITEMS")?.campo).toBe("total");
  });

  it("línea y neto de línea no cuadran", () => {
    const d = clon(boletaEjemplo);
    d.items[0] = { ...d.items[0], cantidad: 3, precioUnitario: 3965, subtotal: 11800 };
    d.total = 11800;
    d.iva = 1884;
    const a = validar(d).advertencias.find((h) => h.codigo === "LINEA_NO_CUADRA");
    expect(a?.campo).toBe("items[0].subtotal");

    const f = clon(facturaReal);
    f.items[0].netoLinea = 9000;
    const b = validar(f).advertencias.find((h) => h.codigo === "NETO_LINEA_NO_CUADRA");
    expect(b?.campo).toBe("items[0].netoLinea");
  });

  it("folio de solo ceros", () => {
    const a = validar({ ...facturaReal, folio: "0000000" }).advertencias.find((h) => h.codigo === "FOLIO_SOSPECHOSO");
    expect(a?.campo).toBe("folio");
  });

  describe("cantidad por precio contra el valor de la línea", () => {
    const conLinea = (cantidad: number, precioUnitario: number, subtotal: number, descuento: number | null) => {
      const f = clon(facturaReal);
      f.items[0] = { ...f.items[0], cantidad, precioUnitario, subtotal, descuento };
      return validar(f).advertencias.find((h) => h.codigo === "LINEA_NO_CUADRA");
    };

    it("acepta el valor de la línea antes del descuento", () => {
      expect(conLinea(50, 480, 24000, 1920)).toBeUndefined();
    });

    it("acepta el valor de la línea después del descuento", () => {
      expect(conLinea(50, 480, 22080, 1920)).toBeUndefined();
      expect(conLinea(551, 7659, 4218609, 1500)).toBeUndefined();
    });

    it("sigue avisando si no coincide con ninguna de las dos formas", () => {
      const a = conLinea(50, 480, 22000, 1920);
      expect(a?.campo).toBe("items[0].subtotal");
      expect(a?.esperado).toBe(24000);
      expect(a?.obtenido).toBe(22000);
    });

    it("sin descuento sigue avisando", () => {
      expect(conLinea(50, 480, 22080, null)?.campo).toBe("items[0].subtotal");
    });
  });

  describe("neto de línea contra subtotal, descuento y flete", () => {
    const conNeto = (subtotal: number, descuento: number | null, flete: number | null, netoLinea: number) => {
      const f = clon(facturaReal);
      f.items[0] = { ...f.items[0], subtotal, descuento, flete, netoLinea };
      return validar(f).advertencias.find((h) => h.codigo === "NETO_LINEA_NO_CUADRA" && h.campo === "items[0].netoLinea");
    };

    it("acepta subtotal antes del descuento", () => {
      expect(conNeto(24000, 1920, 0, 22080)).toBeUndefined();
      expect(conNeto(11895, 2807, 591, 9679)).toBeUndefined();
    });

    it("acepta subtotal que ya viene con el descuento aplicado", () => {
      expect(conNeto(22080, 1920, null, 22080)).toBeUndefined();
      expect(conNeto(22080, 1920, 300, 22380)).toBeUndefined();
    });

    it("sigue avisando cuando no coincide con ninguna de las dos formas", () => {
      const a = conNeto(5182, 1036, 278, 4422);
      expect(a?.esperado).toBe(4424);
      expect(a?.obtenido).toBe(4422);
      expect(conNeto(1000, null, null, 900)?.campo).toBe("items[0].netoLinea");
    });
  });

  describe("impuestos específicos por línea", () => {
    const conImpuestos = (montos: Array<number | null>) => {
      const f = clon(facturaReal);
      f.items.forEach((it, i) => { it.impuestoEspecifico = montos[i]; });
      return f;
    };
    const buscar = (d: DocumentoExtraido) => validar(d).advertencias.find((h) => h.codigo === "IMPUESTO_ESPECIFICO_NO_CUADRA");

    it("no avisa cuando la suma de las líneas coincide con los impuestos adicionales", () => {
      expect(buscar(conImpuestos([1800, 320, 320, 700, 163, 163]))).toBeUndefined();
    });

    it("avisa cuando la suma de las líneas difiere de los impuestos adicionales", () => {
      const a = buscar(conImpuestos([1836, 322, 322, 748, 220, 220]));
      expect(a?.campo).toBe("impuestosAdicionales");
      expect(a?.esperado).toBe(3466);
      expect(a?.obtenido).toBe(3668);
    });

    it("tolera una diferencia de redondeo de hasta un peso por línea", () => {
      expect(buscar(conImpuestos([1801, 321, 320, 701, 163, 164]))).toBeUndefined();
    });

    it("no avisa si alguna línea no trae impuesto específico", () => {
      expect(buscar(conImpuestos([1836, 322, null, 748, 220, 220]))).toBeUndefined();
      expect(buscar(conImpuestos([null, null, null, null, null, null]))).toBeUndefined();
    });

    it("avisa si las líneas traen impuestos y el encabezado no", () => {
      const f = conImpuestos([1800, 320, 320, 700, 163, 163]);
      f.impuestosAdicionales = [];
      expect(buscar(f)?.esperado).toBe(0);
    });

    it("no se aplica a boletas", () => {
      const b = clon(boletaEjemplo);
      b.items.forEach((it) => { it.impuestoEspecifico = 500; });
      expect(buscar(b)).toBeUndefined();
    });
  });
});

describe("sugerencias de neto", () => {
  it("sugiere la suma de líneas cuando coinciden IVA y total", () => {
    const v = validar({ ...facturaReal, neto: 25813, iva: 4865 });
    expect(v.sugerencias).toHaveLength(1);
    expect(v.sugerencias[0].campo).toBe("neto");
    expect(v.sugerencias[0].actual).toBe(25813);
    expect(v.sugerencias[0].sugerido).toBe(25613);
  });

  it("no sugiere nada con el neto correcto", () => {
    expect(validar(facturaReal).sugerencias).toEqual([]);
  });

  it("no inventa nada si IVA y total no coinciden", () => {
    const v = validar({ ...facturaReal, neto: 25813, iva: 4186, total: 50000 });
    expect(v.sugerencias).toEqual([]);
  });

  it("ok sigue siendo false cuando hay sugerencia", () => {
    const v = validar({ ...facturaReal, neto: 25813, iva: 4865 });
    expect(v.sugerencias).toHaveLength(1);
    expect(v.ok).toBe(false);
  });
});

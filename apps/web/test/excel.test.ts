import type { RegistroDocumento } from "@facturin/core";
// `fflate` llega con `write-excel-file`; aquí solo sirve para abrir el archivo generado.
import { strFromU8, unzipSync } from "fflate";
import { descargarExcel } from "../src/lib/excel";

function registro(cambios: Partial<RegistroDocumento["documento"]> = {}): RegistroDocumento {
  return {
    id: "r1",
    creadoEn: "2026-11-20T10:00:00.000Z",
    validacion: { ok: true, errores: [], advertencias: [], sugerencias: [] },
    procedencia: "dispositivo",
    editadoPorUsuario: false,
    documento: {
      tipoDocumento: "factura",
      emisor: "Distribuidora Ficticia SpA",
      rutEmisor: "11111111-1",
      receptor: null,
      folio: "000123",
      fecha: "2024-07-29",
      items: [
        {
          codigo: "00742",
          descripcion: '=HYPERLINK("http://ejemplo.invalid";"abrir")',
          cantidad: 1.5,
          precioUnitario: 1000,
          subtotal: 1500,
          descuento: null,
          flete: null,
          netoLinea: 1500,
          impuestoEspecifico: null,
        },
      ],
      neto: 1500,
      exento: null,
      depositoEnvases: null,
      iva: 285,
      impuestosAdicionales: [],
      total: 1785,
      categoria: "alimentacion",
      ...cambios,
    },
  };
}

interface Descarga {
  nombre: string;
  blob: Blob;
}

/** Lo mínimo del navegador que usa la descarga; guarda cada archivo que se habría bajado. */
function simularNavegador(): Descarga[] {
  const descargas: Descarga[] = [];
  let ultimo: Blob | undefined;
  jest.spyOn(URL, "createObjectURL").mockImplementation((objeto) => {
    ultimo = objeto as Blob;
    return "blob:prueba";
  });
  jest.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  const crearEnlace = () => {
    const enlace = { style: {}, href: "", download: "", click: () => descargas.push({ nombre: enlace.download, blob: ultimo! }) };
    return enlace;
  };
  Object.assign(globalThis, {
    document: { createElement: crearEnlace, body: { appendChild: () => {}, removeChild: () => {} } },
  });
  return descargas;
}

const atributos = (etiqueta: string): Record<string, string> =>
  Object.fromEntries([...etiqueta.matchAll(/([\w:]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

const decodificar = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

const bloque = (xml: string, nombre: string) =>
  new RegExp(`<${nombre}[ >][\\s\\S]*?</${nombre}>`).exec(xml)?.[0] ?? "";

const etiquetas = (xml: string, nombre: string) => xml.match(new RegExp(`<${nombre}[ />][^>]*>|<${nombre}>`, "g")) ?? [];

/** Abre el `.xlsx` y permite consultar sus celdas por hoja (1, 2) y dirección (`A2`). */
async function abrir(blob: Blob) {
  const archivos = unzipSync(new Uint8Array(await blob.arrayBuffer()));
  const xml = (ruta: string) => strFromU8(archivos[ruta]);
  const hoja = (n: number) => xml(`xl/worksheets/sheet${n}.xml`);
  const cadenas = [...xml("xl/sharedStrings.xml").matchAll(/<t(?: [^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decodificar(m[1]));
  const estilos = xml("xl/styles.xml");
  const formatos = new Map<string, string>([["49", "@"]]);
  for (const etiqueta of etiquetas(estilos, "numFmt")) {
    const a = atributos(etiqueta);
    formatos.set(a.numFmtId, decodificar(a.formatCode));
  }
  const xfs = etiquetas(bloque(estilos, "cellXfs"), "xf").map(atributos);
  const fuentes = bloque(estilos, "fonts").match(/<font>[\s\S]*?<\/font>|<font\/>/g) ?? [];

  function celda(n: number, direccion: string) {
    const encontrada = new RegExp(`<c r="${direccion}"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`).exec(hoja(n));
    if (!encontrada) return null;
    const a = atributos(encontrada[1]);
    const crudo = /<v>([\s\S]*?)<\/v>/.exec(encontrada[2] ?? "")?.[1];
    const estilo = xfs[Number(a.s ?? 0)];
    return {
      tipo: a.t === "s" ? "texto" : "numero",
      valor: crudo === undefined ? null : a.t === "s" ? cadenas[Number(crudo)] : Number(crudo),
      formato: formatos.get(estilo?.numFmtId ?? "0") ?? null,
      negrita: /<b\s*\/>/.test(fuentes[Number(estilo?.fontId ?? 0)] ?? ""),
    };
  }

  return { celda, hoja, libro: xml("xl/workbook.xml"), rutas: Object.keys(archivos) };
}

async function exportar(registros: RegistroDocumento[], nombre?: string) {
  const descargas = simularNavegador();
  await descargarExcel(registros, nombre);
  expect(descargas).toHaveLength(1);
  return { descarga: descargas[0], libro: await abrir(descargas[0].blob) };
}

afterEach(async () => {
  // La librería retira el enlace de descarga un instante después.
  await new Promise((listo) => setTimeout(listo, 150));
  jest.useRealTimers();
  jest.restoreAllMocks();
  delete (globalThis as { document?: unknown }).document;
});

describe("descargarExcel", () => {
  it("descarga un solo archivo .xlsx con la fecha local del equipo en el nombre", async () => {
    jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "setTimeout", "queueMicrotask"] });
    jest.setSystemTime(new Date(2026, 10, 25, 23, 30));
    const { descarga } = await exportar([registro()]);
    expect(descarga.nombre).toBe("facturin-2026-11-25.xlsx");
    expect(descarga.blob.type).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });

  it("acepta otro nombre de archivo", async () => {
    const { descarga } = await exportar([registro()], "facturin-000123");
    expect(descarga.nombre).toMatch(/^facturin-000123-\d{4}-\d{2}-\d{2}\.xlsx$/);
  });

  it("crea las hojas Documentos y Productos, en ese orden", async () => {
    const { libro } = await exportar([registro()]);
    expect(etiquetas(libro.libro, "sheet").map((e) => atributos(e).name)).toEqual(["Documentos", "Productos"]);
  });

  it("pone encabezados en negrita, fija la primera fila y da ancho a las columnas", async () => {
    const { libro } = await exportar([registro()]);
    expect(libro.celda(1, "A1")).toMatchObject({ valor: "Fecha", negrita: true });
    expect(libro.celda(2, "E1")).toMatchObject({ valor: "Producto", negrita: true });
    expect(libro.celda(2, "E2")?.negrita).toBe(false);
    for (const n of [1, 2]) {
      expect(libro.hoja(n)).toMatch(/<pane [^>]*ySplit="1"/);
      expect(libro.hoja(n)).toMatch(/<col [^>]*width="34"|<col [^>]*width="44"/);
    }
  });

  it("guarda folio, RUT y código como texto con formato de texto, con sus ceros iniciales", async () => {
    const { libro } = await exportar([registro()]);
    expect(libro.celda(1, "E2")).toMatchObject({ tipo: "texto", valor: "000123", formato: "@" });
    expect(libro.celda(1, "C2")).toMatchObject({ tipo: "texto", valor: "11111111-1", formato: "@" });
    expect(libro.celda(2, "D2")).toMatchObject({ tipo: "texto", valor: "00742", formato: "@" });
  });

  it("guarda un texto que parece fórmula como texto, sin ninguna fórmula en el archivo", async () => {
    const { libro } = await exportar([registro({ emisor: "=1+1" })]);
    expect(libro.celda(2, "E2")).toMatchObject({
      tipo: "texto",
      valor: '=HYPERLINK("http://ejemplo.invalid";"abrir")',
      formato: "@",
    });
    expect(libro.celda(1, "B2")).toMatchObject({ tipo: "texto", valor: "=1+1" });
    for (const n of [1, 2]) expect(libro.hoja(n)).not.toMatch(/<f[ >/]/);
  });

  it("guarda los montos como números con formato de pesos y la cantidad sin formato", async () => {
    const { libro } = await exportar([registro()]);
    expect(libro.celda(1, "K2")).toMatchObject({ tipo: "numero", valor: 1785, formato: '"$"#,##0' });
    expect(libro.celda(2, "G2")).toMatchObject({ tipo: "numero", valor: 1000, formato: '"$"#,##0' });
    expect(libro.celda(2, "F2")).toMatchObject({ tipo: "numero", valor: 1.5, formato: null });
  });

  it("guarda las fechas como fechas de planilla, en días enteros", async () => {
    const { libro } = await exportar([registro()]);
    // 45502 es el número de serie del 29-07-2024.
    expect(libro.celda(1, "A2")).toMatchObject({ tipo: "numero", valor: 45502, formato: "dd-mm-yyyy" });
    expect(libro.celda(2, "A2")).toMatchObject({ tipo: "numero", valor: 45502, formato: "dd-mm-yyyy" });
  });

  it("deja sin valor las celdas de datos ausentes", async () => {
    const { libro } = await exportar([registro()]);
    expect(libro.celda(1, "H2")?.valor ?? null).toBeNull();
    expect(libro.celda(2, "I2")?.valor ?? null).toBeNull();
  });

  it("sin documentos genera las hojas con sus encabezados", async () => {
    const { libro } = await exportar([]);
    expect(libro.celda(1, "A1")?.valor).toBe("Fecha");
    expect(libro.celda(1, "A2")).toBeNull();
    expect(libro.celda(2, "A2")).toBeNull();
  });

  it("genera completo un historial grande", async () => {
    const muchos = Array.from({ length: 1500 }, (_, i) => ({ ...registro({ folio: `0${i}` }), id: `r${i}` }));
    const { libro } = await exportar(muchos);
    expect(libro.celda(1, "E1501")?.valor).toBe("01499");
    expect(libro.celda(2, "C1501")?.valor).toBe("01499");
  });
});

describe("descargarExcel en inglés", () => {
  it("escribe las hojas en inglés y las fechas como aaaa-mm-dd", async () => {
    const descargas = simularNavegador();
    await descargarExcel([registro()], "export", "en");
    const libro = await abrir(descargas[0].blob);
    expect(etiquetas(libro.libro, "sheet").map((e) => atributos(e).name)).toEqual(["Documents", "Products"]);
    expect(libro.celda(1, "A1")).toMatchObject({ valor: "Date" });
    expect(libro.celda(1, "A2")).toMatchObject({ valor: 45502, formato: "yyyy-mm-dd" });
  });
});

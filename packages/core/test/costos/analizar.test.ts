import { analizarCostos, CONFIG_COSTOS_POR_DEFECTO } from "../../src/costos/analizar";
import { claveProducto } from "../../src/costos/producto";
import type { DocumentoExtraido, ItemDocumento, RegistroDocumento } from "../../src/tipos";

const RUT = "76.123.456-7";
const linea = (extra: Partial<ItemDocumento> = {}): ItemDocumento => ({
  codigo: "A-12",
  descripcion: "Coca-Cola 1,5 L",
  cantidad: 6,
  precioUnitario: null,
  subtotal: null,
  descuento: null,
  flete: null,
  netoLinea: 5880,
  impuestoEspecifico: null,
  ...extra,
});
const doc = (fecha: string | null, items: ItemDocumento[], rutEmisor: string | null = RUT): DocumentoExtraido => ({
  tipoDocumento: "factura",
  emisor: "Distribuidora",
  rutEmisor,
  receptor: null,
  folio: "1",
  fecha,
  items,
  neto: null,
  exento: null,
  depositoEnvases: null,
  iva: null,
  impuestosAdicionales: [],
  total: null,
  categoria: "alimentacion",
});
const registro = (id: string, documento: DocumentoExtraido, ok = true): RegistroDocumento => ({
  id,
  creadoEn: `${documento.fecha ?? "2026-01-01"}T10:00:00.000Z`,
  documento,
  validacion: { ok, errores: ok ? [] : [{ codigo: "TOTAL_NO_CUADRA", mensaje: "x" }], advertencias: [], sugerencias: [] },
  procedencia: "dispositivo",
  editadoPorUsuario: false,
});

const anterior = registro("r1", doc("2026-11-01", [linea()])); // costo 980
const nuevo = doc("2026-11-20", [linea({ netoLinea: 6360 })]); // costo 1060
const clave = claveProducto(RUT, linea())!;

describe("analizarCostos", () => {
  it("avisa del alza con diferencia y variación", () => {
    const [a] = analizarCostos(nuevo, [anterior], {});
    expect(a).toMatchObject({
      tipo: "alza", clave, costoAnterior: 980, costoNuevo: 1060, diferencia: 80, variacionPct: 8.2,
      documentoAnteriorId: "r1", margen: null,
    });
  });

  it("agrega margen y precio sugerido si hay precio de venta", () => {
    const [a] = analizarCostos(nuevo, [anterior], { [clave]: 1490 });
    expect(a.margen).toEqual({ precioVenta: 1490, margenAntes: 21.7, margenAhora: 15.3, precioSugerido: 1690 });
  });

  it("no sugiere precio si el margen actual ya alcanza el objetivo", () => {
    const [a] = analizarCostos(nuevo, [anterior], { [clave]: 2000 });
    expect(a.margen?.precioSugerido).toBeNull();
  });

  it("no alerta bajo el umbral ni si el costo baja o se mantiene", () => {
    expect(analizarCostos(doc("2026-11-20", [linea({ netoLinea: 6000 })]), [anterior], {})).toEqual([]); // 1000, +2 %
    expect(analizarCostos(doc("2026-11-20", [linea({ netoLinea: 5000 })]), [anterior], {})).toEqual([]);
    expect(analizarCostos(doc("2026-11-20", [linea()]), [anterior], {})).toEqual([]);
  });

  it("respeta el umbral de la configuración", () => {
    const d = doc("2026-11-20", [linea({ netoLinea: 6000 })]);
    expect(analizarCostos(d, [anterior], {}, { ...CONFIG_COSTOS_POR_DEFECTO, umbralAlzaPct: 2 })).toHaveLength(1);
  });

  it("ignora el propio documento y los de fecha igual o posterior", () => {
    const mismo = registro("r2", nuevo);
    const posterior = registro("r3", doc("2026-12-01", [linea({ netoLinea: 9000 })]));
    expect(analizarCostos(nuevo, [mismo, posterior], {})).toEqual([]);
  });

  it("ignora registros con errores de validación y usa el anterior válido", () => {
    const malo = registro("r0", doc("2026-11-10", [linea({ netoLinea: 3000 })]), false);
    const [a] = analizarCostos(nuevo, [anterior, malo], {});
    expect(a.documentoAnteriorId).toBe("r1");
    expect(a.costoAnterior).toBe(980);
  });

  it("usa el registro más reciente que contenga ese producto", () => {
    const otro = registro("r4", doc("2026-11-10", [linea({ codigo: "B-1", descripcion: "Otro" })]));
    const [a] = analizarCostos(nuevo, [anterior, otro], {});
    expect(a.documentoAnteriorId).toBe("r1");
  });

  it("no compara sin emisor o sin fecha", () => {
    expect(analizarCostos(doc("2026-11-20", [linea({ netoLinea: 6360 })], null), [anterior], {})).toEqual([]);
    expect(analizarCostos(doc(null, [linea({ netoLinea: 6360 })]), [anterior], {})).toEqual([]);
  });

  it("no produce NaN con cantidad 0, costo anterior no calculable o neto negativo", () => {
    expect(analizarCostos(doc("2026-11-20", [linea({ cantidad: 0 })]), [anterior], {})).toEqual([]);
    expect(analizarCostos(doc("2026-11-20", [linea({ netoLinea: -600 })]), [anterior], {})).toEqual([]);
    const previoMalo = registro("r5", doc("2026-11-02", [linea({ cantidad: 0 })]));
    expect(analizarCostos(nuevo, [previoMalo], {})).toEqual([]);
  });

  it("ordena las alertas de mayor a menor variación", () => {
    const prev = registro("r6", doc("2026-11-01", [linea(), linea({ codigo: "B-1", descripcion: "Aceite", netoLinea: 1800, cantidad: 1 })]));
    const nuevoDoc = doc("2026-11-20", [
      linea({ netoLinea: 6360 }), // +8,2 %
      linea({ codigo: "B-1", descripcion: "Aceite", netoLinea: 2010, cantidad: 1 }), // +11,7 %
    ]);
    const alertas = analizarCostos(nuevoDoc, [prev], {});
    expect(alertas.map((a) => a.variacionPct)).toEqual([11.7, 8.2]);
  });
});

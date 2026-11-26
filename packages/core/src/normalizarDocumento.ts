import { aEntero, normalizarFecha, normalizarRut } from "./normalizar";
import { plazoDesdeCondicion } from "./pagos/condicion";
import type { Categoria, DocumentoExtraido, ImpuestoAdicional, ItemDocumento, TipoDocumento } from "./tipos";

const TIPOS_DOCUMENTO: readonly TipoDocumento[] = ["factura", "boleta", "otro"];
const CATEGORIAS: readonly Categoria[] = ["alimentacion", "transporte", "oficina", "servicios", "otro"];

// Acepta el valor solo si, en minúsculas y sin espacios alrededor, pertenece a la lista; si no, "otro".
function deLista<T extends string>(valor: unknown, permitidos: readonly T[], porDefecto: T): T {
  if (typeof valor !== "string") return porDefecto;
  const limpio = valor.trim().toLowerCase();
  return (permitidos as readonly string[]).includes(limpio) ? (limpio as T) : porDefecto;
}

// Textos que el modelo escribe cuando el documento no trae el dato. Tratados como dato
// real, un código "N/A" juntaría productos distintos en una misma clave.
const CAMPO = "(?:(?:receptor|cliente|emisor|c[oó]digo|nombre(?: del (?:cliente|receptor|emisor))?) )?";
const SIN_DATO = [
  "n ?\\/ ?a",
  "none",
  "null",
  "undefined",
  "unknown(?: (?:customer|receiver|issuer|code))?",
  "-+",
  "(?:.* )?not (?:available|provided|found|specified|applicable)",
  `${CAMPO}(?:desconocid[oa]|no (?:disponible|aplica|especificad[oa]|encontrad[oa]|identificad[oa]))`,
  "sin (?:informaci[oó]n|datos|c[oó]digo|nombre)",
];
const RELLENO = new RegExp(`^(?:${SIN_DATO.join("|")})$`, "i");
// El modelo a veces repite el nombre del campo cuando no hay receptor.
const ECO_RECEPTOR = /^(?:receptor|customer(?: name)?)\s*:?$/i;

// El IVA tiene su propio campo; el modelo a veces lo repite entre los otros impuestos.
const NOMBRE_IVA = /^i\.?v\.?a\.?(?:\s*\(?\s*19\s*%\s*\)?)?\s*:?$/i;

function texto(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  const s = String(valor).trim();
  return s === "" || RELLENO.test(s) ? null : s;
}

function receptor(valor: unknown): string | null {
  const s = texto(valor);
  return s !== null && ECO_RECEPTOR.test(s) ? null : s;
}

function objeto(valor: unknown): Record<string, unknown> {
  return valor !== null && typeof valor === "object" ? (valor as Record<string, unknown>) : {};
}

// El modelo puede tomar el total de una boleta como neto y sumarle el IVA otra vez. Solo se
// corrige si lo leído lo demuestra: los ítems suman ese monto, el IVA es el que va incluido
// en él, el total es la suma de ambos y no hay otros montos que lo expliquen.
function tieneIvaSumadoDosVeces(doc: DocumentoExtraido): boolean {
  const { neto, iva, total } = doc;
  if (doc.tipoDocumento !== "boleta" || neto === null || iva === null || iva <= 0 || total !== neto + iva) return false;
  if (doc.exento || doc.depositoEnvases || doc.impuestosAdicionales.length > 0) return false;
  const itemsSumanElNeto = doc.items.length > 0 && doc.items.reduce((suma, i) => suma + (i.subtotal ?? NaN), 0) === neto;
  return itemsSumanElNeto && Math.abs(iva - Math.round((neto * 19) / 119)) <= 1;
}

export function normalizarDocumento(crudo: unknown): DocumentoExtraido {
  const c = objeto(crudo);
  const items = Array.isArray(c.items) ? c.items : [];
  const impuestos = Array.isArray(c.impuestosAdicionales) ? c.impuestosAdicionales : [];
  const plazoDias = plazoDesdeCondicion(c.condicionPago);
  const fechaVencimiento = normalizarFecha(c.fechaVencimiento);
  const tipoDocumento = deLista(c.tipoDocumento, TIPOS_DOCUMENTO, "otro");
  const neto = aEntero(c.neto);
  const iva = aEntero(c.iva);
  const total = aEntero(c.total);
  // Con IVA, el neto de una boleta no puede ser igual al total: es el total copiado en otro campo.
  const netoImposible = tipoDocumento === "boleta" && iva !== null && iva > 0 && neto === total;
  const documento: DocumentoExtraido = {
    // Solo se agregan si se pudieron interpretar.
    ...(plazoDias !== null && { plazoDias }),
    ...(fechaVencimiento !== null && { fechaVencimiento }),
    tipoDocumento,
    emisor: texto(c.emisor),
    rutEmisor: normalizarRut(texto(c.rutEmisor)),
    receptor: receptor(c.receptor),
    folio: texto(c.folio),
    fecha: normalizarFecha(c.fecha),
    items: items.map((crudoItem): ItemDocumento => {
      const it = objeto(crudoItem);
      return {
        codigo: texto(it.codigo),
        descripcion: texto(it.descripcion) || "",
        cantidad: aEntero(it.cantidad),
        precioUnitario: aEntero(it.precioUnitario),
        subtotal: aEntero(it.subtotal),
        descuento: aEntero(it.descuento),
        flete: aEntero(it.flete),
        netoLinea: aEntero(it.netoLinea),
        impuestoEspecifico: aEntero(it.impuestoEspecifico),
      };
    }),
    neto: netoImposible ? null : neto,
    exento: aEntero(c.exento),
    depositoEnvases: aEntero(c.depositoEnvases),
    iva,
    impuestosAdicionales: impuestos
      .map((crudoImp) => {
        const i = objeto(crudoImp);
        return { nombre: texto(i.nombre) || "", monto: aEntero(i.monto) };
      })
      .filter((i): i is ImpuestoAdicional => i.monto !== null && i.monto !== 0)
      .filter((i) => !(i.monto === iva && NOMBRE_IVA.test(i.nombre))),
    total,
    categoria: deLista(c.categoria, CATEGORIAS, "otro"),
  };
  return tieneIvaSumadoDosVeces(documento) ? { ...documento, neto: null, total: documento.neto } : documento;
}

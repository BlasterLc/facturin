import type { Idioma } from "../mensajes";
import type { Diferencia, DocumentoExtraido, MotivoDiferencia, Recepcion } from "../tipos";

interface Frases {
  inicio(folio: string | null, fecha: string | null): string;
  cantidades(facturado: string, recibido: string): string;
  faltante: Record<MotivoDiferencia, string>;
  sinCantidad: Record<MotivoDiferencia, string>;
  monto(valor: string): string;
  cierre: string;
}

const FRASES: Record<Idioma, Frases> = {
  es: {
    inicio: (folio, fecha) =>
      `Hola. Recibimos ${folio ? `la factura N° ${folio}` : "su factura"}${fecha ? ` del ${fecha}` : ""}. Encontramos estas diferencias:`,
    cantidades: (facturado, recibido) => `facturaron ${facturado}, recibimos bien ${recibido}.`,
    faltante: { falta: "Faltan", danado: "Dañados" },
    sinCantidad: { falta: "no llegó", danado: "llegó dañado" },
    monto: (valor) => `(aprox. ${valor} con IVA)`,
    cierre: "¿Pueden reponer o enviar la nota de crédito? Gracias.",
  },
  en: {
    inicio: (folio, fecha) =>
      `Hello. We received ${folio ? `invoice No. ${folio}` : "your invoice"}${fecha ? ` dated ${fecha}` : ""}. We found these differences:`,
    cantidades: (facturado, recibido) => `billed ${facturado}, received in good condition ${recibido}.`,
    faltante: { falta: "Missing", danado: "Damaged" },
    sinCantidad: { falta: "did not arrive", danado: "arrived damaged" },
    monto: (valor) => `(about ${valor} incl. VAT)`,
    cierre: "Could you replace the items or send a credit note? Thank you.",
  },
};

/** Punto de miles y coma decimal, como en la factura. */
function numero(valor: number): string {
  const [entero, decimales] = String(Math.round(valor * 1000) / 1000).split(".");
  const conMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decimales ? `${conMiles},${decimales}` : conMiles;
}

function fechaCorta(iso: string | null): string | null {
  if (!iso) return null;
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return partes ? `${partes[3]}-${partes[2]}-${partes[1]}` : iso;
}

function linea(d: Diferencia, frases: Frases): string {
  const detalle =
    d.facturado === null
      ? frases.sinCantidad[d.motivo]
      : `${frases.cantidades(numero(d.facturado), numero(d.recibido))} ${frases.faltante[d.motivo]}: ${numero(d.facturado - d.recibido)}`;
  const monto = d.montoAproximado === null ? "" : ` ${frases.monto(`$${numero(d.montoAproximado)}`)}`;
  return `- ${d.descripcion}: ${detalle}${monto}`;
}

/** Borrador del mensaje al proveedor con lo que no llegó bien; `""` si no hay diferencias. */
export function mensajeProveedor(documento: DocumentoExtraido, recepcion: Recepcion, idioma: Idioma): string {
  if (recepcion.diferencias.length === 0) return "";
  const frases = FRASES[idioma];
  return [
    frases.inicio(documento.folio, fechaCorta(documento.fecha)),
    ...recepcion.diferencias.map((d) => linea(d, frases)),
    frases.cierre,
  ].join("\n");
}

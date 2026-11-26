import { fechaLocal, type OrigenRegistro, type RegistroDocumento } from "@facturin/core";
import type { Textos } from "../idiomas";

/** Fecha del documento; si no tiene, el día local en que se guardó. */
const fechaDe = (r: RegistroDocumento): string => r.documento.fecha ?? fechaLocal(new Date(r.creadoEn));

export type FiltroOrigen = "todos" | OrigenRegistro;

export function opcionesOrigen(t: Textos): Array<{ valor: FiltroOrigen; texto: string }> {
  return [
    { valor: "todos", texto: t.origen.todos },
    { valor: "dispositivo", texto: t.origen.dispositivo },
    { valor: "nube", texto: t.origen.nube },
    { valor: "manual", texto: t.origen.aMano },
  ];
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * Filtra el historial por proveedor o folio (sin importar tildes ni mayúsculas), por el
 * mes del documento (`AAAA-MM`; si no tiene fecha, cuenta el día en que se guardó) y por origen.
 */
export function filtrarRegistros(
  registros: RegistroDocumento[],
  { texto, mes, origen }: { texto: string; mes: string; origen: FiltroOrigen },
): RegistroDocumento[] {
  const buscado = normalizar(texto.trim());
  return registros.filter((r) => {
    if (origen !== "todos" && r.procedencia !== origen) return false;
    if (mes && !fechaDe(r).startsWith(mes)) return false;
    if (!buscado) return true;
    return normalizar(r.documento.emisor ?? "").includes(buscado) || (r.documento.folio ?? "").includes(buscado);
  });
}

/** Meses (`AAAA-MM`) que tienen documentos, del más reciente al más antiguo, con su nombre ("Noviembre 2026"). `nombresMes` son los nombres en el idioma de la pantalla. */
export function mesesConDocumentos(registros: RegistroDocumento[], nombresMes: string[]): Array<{ valor: string; texto: string }> {
  const meses = new Set(registros.map((r) => fechaDe(r).slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m)));
  return [...meses]
    .sort()
    .reverse()
    .map((valor) => ({ valor, texto: `${nombresMes[Number(valor.slice(5)) - 1] ?? valor.slice(5)} ${valor.slice(0, 4)}` }));
}

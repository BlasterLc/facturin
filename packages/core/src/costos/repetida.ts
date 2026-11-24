import type { DocumentoExtraido, RegistroDocumento } from "../tipos";

export interface Repetida {
  regla: "mismo-folio" | "mismo-total-y-fecha";
  registroId: string;
  folio: string | null;
  fecha: string | null;
}

const folioUtil = (folio: string | null): folio is string => !!folio && !/^0+$/.test(folio.trim()) && folio.trim() !== "";

function masReciente(candidatos: RegistroDocumento[]): RegistroDocumento | undefined {
  return [...candidatos].sort((a, b) => (a.creadoEn < b.creadoEn ? 1 : -1))[0];
}

function aRepetida(regla: Repetida["regla"], r: RegistroDocumento): Repetida {
  return { regla, registroId: r.id, folio: r.documento.folio, fecha: r.documento.fecha };
}

export function detectarRepetida(
  documento: DocumentoExtraido,
  historial: RegistroDocumento[],
  opciones: { excluirId?: string } = {},
): Repetida | null {
  if (!documento.rutEmisor) return null;
  const mismoEmisor = historial.filter((r) => r.id !== opciones.excluirId && r.documento.rutEmisor === documento.rutEmisor);

  if (folioUtil(documento.folio)) {
    const porFolio = masReciente(mismoEmisor.filter((r) => r.documento.folio?.trim() === documento.folio!.trim()));
    if (porFolio) return aRepetida("mismo-folio", porFolio);
  }
  if (documento.total && documento.total > 0 && documento.fecha) {
    const porTotal = masReciente(
      mismoEmisor.filter((r) => r.documento.total === documento.total && r.documento.fecha === documento.fecha),
    );
    if (porTotal) return aRepetida("mismo-total-y-fecha", porTotal);
  }
  return null;
}

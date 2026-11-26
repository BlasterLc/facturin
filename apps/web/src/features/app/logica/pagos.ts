import {
  claveFolio,
  resumenPagos,
  type Diferencia,
  type PagoListado,
  type RegistroDocumento,
  type RepositorioDocumentos,
  type ResumenPagos,
} from "@facturin/core";

export interface FilaPago extends PagoListado {
  /** La factura no tiene total: suma 0 y hay que decirlo. */
  sinTotal: boolean;
  /** Lo que no llegó bien, aunque se haya contado en otra copia de la misma factura. */
  diferencias: Diferencia[];
}

type Grupo = "vencidas" | "proximas" | "posteriores" | "sinPlazo" | "pagadas";

export type PagosPantalla = Omit<ResumenPagos, Grupo> & Record<Grupo, FilaPago[]>;

/** Identifica la misma factura entre copias: emisor + folio; sin ellos, el propio id. */
export function claveFactura({ id, documento }: RegistroDocumento): string {
  const folio = claveFolio(documento.folio);
  return documento.rutEmisor && folio !== null ? `${documento.rutEmisor}|${folio}` : id;
}

/** `hoy` es la fecha local del equipo (`fechaLocal(new Date())`). */
export async function cargarPagos(repositorio: RepositorioDocumentos, hoy: string): Promise<PagosPantalla> {
  const registros = await repositorio.listar();
  const resumen = resumenPagos(registros, hoy);

  // Entre varias copias contadas vale la revisión más reciente.
  const recepciones = new Map<string, NonNullable<RegistroDocumento["recepcion"]>>();
  for (const registro of registros) {
    const { recepcion } = registro;
    if (!recepcion || registro.documento.tipoDocumento !== "factura") continue;
    const actual = recepciones.get(claveFactura(registro));
    if (!actual || recepcion.revisadaEn > actual.revisadaEn) recepciones.set(claveFactura(registro), recepcion);
  }

  const filas = (grupo: PagoListado[]): FilaPago[] =>
    grupo.map((p) => ({
      ...p,
      sinTotal: p.registro.documento.total === null,
      diferencias: recepciones.get(claveFactura(p.registro))?.diferencias ?? [],
    }));

  return {
    ...resumen,
    vencidas: filas(resumen.vencidas),
    proximas: filas(resumen.proximas),
    posteriores: filas(resumen.posteriores),
    sinPlazo: filas(resumen.sinPlazo),
    pagadas: filas(resumen.pagadas),
  };
}

async function cambiarPagado(id: string, repositorio: RepositorioDocumentos, pagadoEn: string | null): Promise<void> {
  const registro = await repositorio.obtener(id);
  if (!registro?.pago) throw new Error("La factura no tiene plazo de pago.");
  await repositorio.actualizar(id, { pago: { ...registro.pago, pagadoEn } });
}

export function marcarPagada(id: string, repositorio: RepositorioDocumentos, ahora: Date): Promise<void> {
  return cambiarPagado(id, repositorio, ahora.toISOString());
}

export function deshacerPago(id: string, repositorio: RepositorioDocumentos): Promise<void> {
  return cambiarPagado(id, repositorio, null);
}

import type { OrigenRegistro, RegistroDocumento } from "./tipos";

export interface FiltroDocumentos {
  desde?: string;
  hasta?: string;
  emisor?: string;
  procedencia?: OrigenRegistro;
}

export type NuevoRegistro = Omit<RegistroDocumento, "id" | "creadoEn">;

export interface RepositorioDocumentos {
  guardar(registro: NuevoRegistro): Promise<RegistroDocumento>;
  obtener(id: string): Promise<RegistroDocumento | null>;
  listar(filtro?: FiltroDocumentos): Promise<RegistroDocumento[]>;
  actualizar(
    id: string,
    cambios: Partial<Pick<RegistroDocumento, "documento" | "validacion" | "editadoPorUsuario" | "recepcion" | "pago">>,
  ): Promise<RegistroDocumento>;
  eliminar(id: string): Promise<void>;
  contarPorProcedencia(): Promise<Record<OrigenRegistro, number>>;
}

export class ErrorAlmacenamiento extends Error {
  constructor(mensaje: string, opciones?: { cause?: unknown }) {
    super(mensaje, opciones);
    this.name = "ErrorAlmacenamiento";
  }
}

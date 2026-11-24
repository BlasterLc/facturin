export type TipoDocumento = "factura" | "boleta" | "otro";
export type Categoria = "alimentacion" | "transporte" | "oficina" | "servicios" | "otro";

export interface ItemDocumento {
  codigo: string | null;
  descripcion: string;
  cantidad: number | null;
  precioUnitario: number | null;
  subtotal: number | null;
  descuento: number | null;
  flete: number | null;
  netoLinea: number | null;
  impuestoEspecifico: number | null;
}

export interface ImpuestoAdicional {
  nombre: string;
  monto: number;
}

export interface DocumentoExtraido {
  tipoDocumento: TipoDocumento;
  emisor: string | null;
  rutEmisor: string | null;
  receptor: string | null;
  folio: string | null;
  fecha: string | null;
  items: ItemDocumento[];
  neto: number | null;
  exento: number | null;
  depositoEnvases: number | null;
  iva: number | null;
  impuestosAdicionales: ImpuestoAdicional[];
  total: number | null;
  categoria: Categoria;
}

export interface Hallazgo {
  codigo: string;
  campo?: string;
  mensaje: string;
  esperado?: number;
  obtenido?: number;
  /** Valores para interpolar en el mensaje del catálogo (`mensajeDe`). */
  datos?: Record<string, string | number>;
}

export interface Sugerencia {
  campo: "neto";
  actual: number | null;
  sugerido: number;
  mensaje: string;
}

export interface Validacion {
  ok: boolean;
  errores: Hallazgo[];
  advertencias: Hallazgo[];
  sugerencias: Sugerencia[];
}

export type Procedencia = "dispositivo" | "nube";

export type MotivoEscalamiento =
  | { tipo: "sin-ia-local" }
  | { tipo: "lectura-no-cuadra"; validacion: Validacion; documento: DocumentoExtraido }
  | { tipo: "lectura-fallida" };

export type ResultadoLectura =
  | { estado: "ok"; documento: DocumentoExtraido; validacion: Validacion; procedencia: Procedencia }
  | { estado: "revisar"; documento: DocumentoExtraido; validacion: Validacion; procedencia: Procedencia }
  | { estado: "cancelado" };

export interface OpcionesExtraccion {
  /** Si se aborta, el proveedor no debe enviar la imagen (o debe cortar el envío en curso). */
  signal?: AbortSignal;
}

export interface ProveedorIA {
  disponibleLocal(): Promise<boolean>;
  extraer(imagen: Blob, destino: "dispositivo" | "nube", opciones?: OpcionesExtraccion): Promise<unknown>;
}

export interface OpcionesLectura {
  proveedor: ProveedorIA;
  pedirConsentimientoNube(motivo: MotivoEscalamiento): Promise<boolean>;
  hoy?: Date;
  /** Señal de cancelación; se entrega tal cual a `proveedor.extraer`. */
  signal?: AbortSignal;
}

export type OrigenRegistro = Procedencia | "manual";

export interface RegistroDocumento {
  id: string;
  creadoEn: string;
  documento: DocumentoExtraido;
  validacion: Validacion;
  procedencia: OrigenRegistro;
  editadoPorUsuario: boolean;
  imagen?: Blob;
}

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
  /** Plazo leído de la condición de pago; 0 = contado. Ausente si no se pudo interpretar. */
  plazoDias?: number | null;
  /** Fecha ISO, solo si la factura la imprime. */
  fechaVencimiento?: string | null;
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
  | {
      estado: "revisar";
      documento: DocumentoExtraido;
      validacion: Validacion;
      procedencia: Procedencia;
      /** La nube falló tras una lectura local: se entrega la local con el motivo. */
      falloNube?: "LECTURA_FALLIDA_NUBE" | "LECTURA_SIN_CUPO";
    }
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
  /** Ausente: la factura está por recibir. */
  recepcion?: Recepcion;
  pago?: Pago;
}

export type MotivoDiferencia = "falta" | "danado";

export interface Diferencia {
  /** Posición del ítem al momento de contar. */
  indice: number;
  descripcion: string;
  facturado: number | null;
  /** Unidades que llegaron bien. */
  recibido: number;
  motivo: MotivoDiferencia;
  /** Pesos, aproximado; `null` si la línea no tiene base para calcularlo. */
  montoAproximado: number | null;
}

export interface Recepcion {
  revisadaEn: string;
  diferencias: Diferencia[];
}

export interface Pago {
  plazoDias: number | null;
  vencimiento: string;
  pagadoEn: string | null;
}

export interface PrecioVenta {
  clave: string;
  precioVenta: number;
  actualizadoEn: string;
}

export interface RepositorioPrecios {
  obtenerPrecio(clave: string): Promise<PrecioVenta | null>;
  /** Rechaza si el precio no es un entero positivo. El precio incluye IVA. */
  guardarPrecio(clave: string, precioVenta: number): Promise<PrecioVenta>;
  listarPrecios(): Promise<PrecioVenta[]>;
  obtenerMargenObjetivo(): Promise<number | null>;
  /** Rechaza si el porcentaje no está entre 0 y 95. */
  fijarMargenObjetivo(pct: number): Promise<void>;
}

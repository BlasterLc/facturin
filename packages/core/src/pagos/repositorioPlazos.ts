export interface RepositorioPlazos {
  obtenerPlazo(rutEmisor: string): Promise<number | null>;
  /** Rechaza si el RUT está vacío o el plazo no es un entero entre 0 (contado) y 365. */
  guardarPlazo(rutEmisor: string, plazoDias: number): Promise<void>;
}

export interface EstadoAlmacenIALocal {
  disponibilidad: string | undefined;
  consultado: boolean;
  /** Entre 0 y 1 mientras se descarga el modelo; `null` si no hay una descarga en curso. */
  progreso: number | null;
  error: string | null;
}

export interface AlmacenIALocal {
  estado(): EstadoAlmacenIALocal;
  suscribirse(oyente: () => void): () => void;
  actualizar(): Promise<void>;
  activar(): Promise<void>;
}

export const ESTADO_INICIAL_IA_LOCAL: EstadoAlmacenIALocal = {
  disponibilidad: undefined,
  consultado: false,
  progreso: null,
  error: null,
};

/**
 * Estado de la IA local compartido por toda la app, para que una descarga iniciada en una
 * pantalla siga visible en las demás.
 */
export function crearAlmacenIALocal(deps: {
  consultar: () => Promise<string | undefined>;
  activar: (onProgreso: (fraccion: number) => void) => Promise<void>;
}): AlmacenIALocal {
  let actual = ESTADO_INICIAL_IA_LOCAL;
  const oyentes = new Set<() => void>();

  const fijar = (cambios: Partial<EstadoAlmacenIALocal>) => {
    actual = { ...actual, ...cambios };
    for (const oyente of [...oyentes]) oyente();
  };

  const actualizar = async () => {
    if (actual.progreso !== null) return;
    let disponibilidad: string | undefined;
    try {
      disponibilidad = await deps.consultar();
    } catch {
      disponibilidad = undefined;
    }
    // Una descarga que empezó durante la consulta manda sobre su respuesta.
    if (actual.progreso !== null) return;
    fijar({ disponibilidad, consultado: true });
  };

  return {
    estado: () => actual,
    suscribirse(oyente) {
      oyentes.add(oyente);
      return () => {
        oyentes.delete(oyente);
      };
    },
    actualizar,
    async activar() {
      if (actual.progreso !== null) return;
      fijar({ error: null, progreso: 0, disponibilidad: "downloading", consultado: true });
      try {
        await deps.activar((fraccion) => fijar({ progreso: fraccion }));
      } catch (e) {
        fijar({ error: e instanceof Error ? e.message : String(e) });
      } finally {
        fijar({ progreso: null });
        await actualizar();
      }
    },
  };
}

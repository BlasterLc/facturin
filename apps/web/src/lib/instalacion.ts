/** Qué ofrecer para instalar: el botón (Chrome), la indicación de iPhone o nada. */
export type EstadoInstalacion = "boton" | "ios" | "nada";

/** Lo que se usa de `window`. */
export interface VentanaInstalable extends EventTarget {
  navigator: { userAgent: string; standalone?: boolean };
  matchMedia(consulta: string): { matches: boolean };
}

/** El `beforeinstallprompt` de Chrome; no está en los tipos de TypeScript. */
interface AvisoInstalacion extends Event {
  prompt(): Promise<unknown>;
}

export interface Instalacion {
  estado(): EstadoInstalacion;
  abiertaComoApp(): boolean;
  suscribir(avisar: () => void): () => void;
  instalar(): Promise<void>;
}

export function crearInstalacion(ventana: VentanaInstalable): Instalacion {
  let aviso: AvisoInstalacion | null = null;
  let instalada = false;
  const oyentes = new Set<() => void>();
  const cambio = () => oyentes.forEach((avisar) => avisar());

  ventana.addEventListener("beforeinstallprompt", (evento) => {
    // Sin esto Chrome muestra su propio aviso; se ofrece desde el botón de Escanear.
    evento.preventDefault();
    aviso = evento as AvisoInstalacion;
    cambio();
  });
  ventana.addEventListener("appinstalled", () => {
    instalada = true;
    aviso = null;
    cambio();
  });

  // `standalone` es de Safari en iPhone; los demás responden la consulta de pantalla.
  const abiertaComoApp = () =>
    ventana.navigator.standalone === true || ventana.matchMedia("(display-mode: standalone)").matches;

  return {
    abiertaComoApp,
    estado() {
      if (instalada || abiertaComoApp()) return "nada";
      if (aviso) return "boton";
      return /iPhone|iPad|iPod/.test(ventana.navigator.userAgent) ? "ios" : "nada";
    },
    suscribir(avisar) {
      oyentes.add(avisar);
      return () => {
        oyentes.delete(avisar);
      };
    },
    async instalar() {
      const pendiente = aviso;
      if (!pendiente) return;
      // Chrome deja usar cada aviso una sola vez.
      aviso = null;
      cambio();
      try {
        await pendiente.prompt();
      } catch {
        // Queda disponible el menú del navegador.
      }
    },
  };
}

let delNavegador: Instalacion | null = null;

/** La única instancia sobre `window`; `null` al compilar, donde no hay navegador. */
export function instalacionDelNavegador(): Instalacion | null {
  if (typeof window === "undefined") return null;
  delNavegador ??= crearInstalacion(window);
  return delNavegador;
}

const ORIGENES = ["https://www.google.com/recaptcha/", "https://www.gstatic.com/recaptcha/"];
const PRIMERA_ESPERA_MS = 5000;
const ESPERA_MAXIMA_MS = 60_000;

interface Guion {
  tagName: string;
  src: string;
  onload: unknown;
  attributes: ArrayLike<{ name: string; value: string }>;
  setAttribute(nombre: string, valor: string): void;
  remove(): void;
}

/** Lo que se usa de `window`. */
export interface VentanaVigilada {
  navigator: { onLine: boolean };
  document: { createElement(etiqueta: "script"): any; head: { appendChild(hijo: any): unknown } };
  addEventListener(tipo: string, oyente: (evento?: any) => void, opciones?: boolean | { once?: boolean }): void;
  setTimeout(f: () => void, ms: number): unknown;
}

/**
 * App Check agrega los scripts de reCAPTCHA una sola vez: si uno no carga (por ejemplo, porque la
 * app se abrió sin conexión), las lecturas en la nube quedan esperando para siempre. Esto vuelve a
 * pedirlo cuando vuelve la conexión. Debe llamarse antes de `initializeAppCheck`.
 */
export function vigilarRecaptcha(ventana: VentanaVigilada): void {
  const fallos = new Map<string, number>();

  const reponer = (fallido: Guion) => {
    const nuevo = ventana.document.createElement("script") as Guion;
    for (const { name, value } of Array.from(fallido.attributes)) nuevo.setAttribute(name, value);
    // El `onload` del SDK es el que desbloquea los pedidos de token que estaban en espera.
    nuevo.onload = fallido.onload;
    fallido.remove();
    ventana.document.head.appendChild(nuevo);
  };

  // Los errores de carga no suben por el árbol: solo se ven en fase de captura.
  ventana.addEventListener(
    "error",
    (evento) => {
      const fallido = evento?.target as Guion | null | undefined;
      if (fallido?.tagName !== "SCRIPT" || !ORIGENES.some((o) => fallido.src.startsWith(o))) return;
      const veces = fallos.get(fallido.src) ?? 0;
      fallos.set(fallido.src, veces + 1);
      if (!ventana.navigator.onLine) {
        ventana.addEventListener("online", () => reponer(fallido), { once: true });
        return;
      }
      ventana.setTimeout(() => reponer(fallido), Math.min(PRIMERA_ESPERA_MS * 2 ** veces, ESPERA_MAXIMA_MS));
    },
    true,
  );
}

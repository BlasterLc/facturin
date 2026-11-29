/** Lo único que se usa de `navigator`; falta en los navegadores sin service workers. */
interface Navegador {
  serviceWorker?: { register(url: string, opciones?: RegistrationOptions): Promise<unknown> };
}

/**
 * Registra el service worker que permite abrir la app sin conexión. Solo en la versión compilada:
 * en desarrollo no existe `sw.js` y una copia guardada ocultaría los cambios.
 */
export function registrarServiceWorker(produccion: boolean, navegador: Navegador): void {
  if (!produccion || !navegador.serviceWorker) return;
  navegador.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
    // Sin service worker la app funciona igual, solo que necesita conexión para abrir.
  });
}

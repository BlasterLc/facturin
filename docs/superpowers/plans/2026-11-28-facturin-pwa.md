# Facturín como PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (elegido: en la sesión, sin subagentes). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que Facturín se instale como app en Android y iPhone y que sus pantallas abran sin conexión.

**Architecture:** Un manifiesto estático y cuatro PNG para la instalación. Un service worker propio escrito como plantilla; un script que corre después de `next build` le inyecta la lista de archivos de `out/` y una versión calculada de su contenido. En la app, dos piezas chicas: el botón o indicación de instalar y el aviso de que sin internet no se puede leer una foto.

**Tech Stack:** Next.js 16.4 (export estático), React 19, Jest 30 + ts-jest (entorno `node`), Service Worker y Cache Storage del navegador, Firebase Hosting.

**Spec:** `docs/superpowers/specs/2026-11-28-facturin-pwa-design.md`

## Global Constraints

- Sin dependencias nuevas; `package-lock.json` no cambia.
- Manifiesto: nombre `Facturín`, `start_url` `/inicio`, `scope` `/`, `display` `standalone`, colores del tema, textos en inglés.
- Íconos PNG: 192, 512, 512 *maskable* y 180 (iPhone), a partir de la mascota del logo.
- Service worker: precarga las pantallas de la app, sus archivos y los `.txt` de Next; páginas y `.txt` primero la red; `/_next/static/` primero la copia; nada de otros dominios; sin `skipWaiting` ni recargas propias; se registra solo en la versión compilada; Hosting lo sirve sin caché.
- Textos en inglés (por defecto) y español, en `features/app/idiomas/en.ts` y `es.ts`.
- No cambia el consentimiento.
- En `app/layout.tsx` y `(app)/layout.tsx`, solo cambios de la PWA.
- Pruebas y build con Node 22 (`PATH=$HOME/.nvm/versions/node/v22.23.4/bin:$PATH`).
- Commits en español, sin atribución a Claude. Sin push, merge, despliegue ni lecturas en la nube.

## Review Focus

1. **Señal mala** (la red no responde ni falla): una pantalla guardada se muestra a los 4 s en vez de quedar en blanco. (Tarea 2.) El plazo no está en el diseño; se agrega por "abrirse en una bodega con mala señal" y se declara al entregar.
2. **Instalación del service worker a medias** (un archivo falla o responde un portal cautivo con redirección): no se activa y no deja una caché incompleta. (Tarea 2.)
3. **Detalle sin conexión** (`?id=`, `?_rsc=` y peticiones `HEAD` del router): sale de la copia y conserva la URL pedida. (Tarea 2.)
4. **Peticiones a otros dominios y que no son GET/HEAD** (Firebase, reCAPTCHA, modelo): no se interceptan. (Tarea 2.)
5. **Doble toque o rechazo al instalar**: el diálogo se pide una vez y el botón desaparece. (Tarea 4.)

---

## File Structure

| Archivo (en `apps/web/`) | Responsabilidad |
|---|---|
| `src/app/manifest.webmanifest` (nuevo) | Manifiesto; Next lo enlaza solo. |
| `public/icons/*.png` (nuevos) | Íconos instalables. |
| `scripts/generar-iconos.js` (nuevo) | Rehace los PNG con un Chrome ya instalado (`CHROME=...`). |
| `pwa/sw.js` (nuevo) | Plantilla del service worker. |
| `scripts/generar-sw.js` (nuevo) | Escribe `out/sw.js` con la lista y la versión. |
| `src/lib/serviceWorker.ts` (nuevo) | `registrarServiceWorker`. |
| `src/lib/instalacion.ts` (nuevo) | Estado de instalación, sin React. |
| `src/components/pwa/CapturaInstalacion.tsx` (nuevo) | Escucha `beforeinstallprompt` desde cualquier página. |
| `src/features/app/components/RegistroServiceWorker.tsx` (nuevo) | Registra el service worker desde las pantallas de la app. |
| `src/features/app/hooks/useInstalacion.ts`, `useEnLinea.ts` (nuevos) | Puente a React. |
| `src/features/app/logica/sinConexion.ts` (nuevo) | Cuándo avisar que falta internet. |
| `src/features/app/components/escanear/Instalar.tsx` (nuevo) | Botón o indicación de instalar. |

---

### Task 1: Manifiesto, íconos y metadatos

**Files:** crear `src/app/manifest.webmanifest`, `scripts/generar-iconos.js`, `public/icons/{icono-192,icono-512,icono-maskable-512,icono-apple-180}.png`; modificar `src/app/layout.tsx`; prueba `test/pwa/manifiesto.test.ts`.

**Interfaces:** Produces: rutas `/manifest.webmanifest` y `/icons/<nombre>.png`.

- [ ] **Step 1: Prueba que falla.** `el manifiesto abre en /inicio, a pantalla completa y en inglés` (`name` `Facturín`, `start_url` `/inicio`, `scope` `/`, `display` `standalone`, `lang` `en`, `theme_color` y `background_color` `#ffffff`); `cada ícono existe y mide lo que declara` (lee ancho y alto del encabezado PNG; hay `any` 192 y 512 y un `maskable` 512); `el ícono de iPhone mide 180`.
- [ ] **Step 2:** `npx jest test/pwa/manifiesto` → FAIL (no existe el archivo).
- [ ] **Step 3:** Escribir el manifiesto, el generador de íconos (SVG con la geometría de `components/brand/Logo.tsx` y los colores de `styles/tema.css`, fondo blanco; mascota al 80 % del ancho, y en el *maskable* dentro del círculo central de radio 40 %) y generar los PNG. En `layout.tsx`: `metadata.icons.apple`, `metadata.appleWebApp = { capable: true, title: "Facturín" }` y `viewport.themeColor = "#ffffff"`.
- [ ] **Step 4:** `npx jest test/pwa/manifiesto` → PASS; mirar los PNG.
- [ ] **Step 5:** Commit `Manifiesto e íconos para instalar Facturín`.

### Task 2: Service worker y lista generada en cada compilación

**Files:** crear `pwa/sw.js`, `scripts/generar-sw.js`; modificar `package.json` (`"build": "next build && node scripts/generar-sw.js"`) y `../../firebase.json`; pruebas `test/pwa/serviceWorker.test.ts`, `test/pwa/generarSw.test.ts`.

**Interfaces:**
- Plantilla: marcadores `__VERSION__` (dentro de comillas) y `__ARCHIVOS__` (arreglo JSON de rutas públicas). Caché `facturin-<version>`. Espera de red: 4000 ms.
- `generar-sw.js` exporta `listarArchivos(carpeta: string): Array<{ ruta: string; archivo: string }>` y `generarServiceWorker(carpeta: string, plantilla: string): { version: string; rutas: string[] }` (escribe `<carpeta>/sw.js`). Pantallas: `inicio`, `historial`, `historial/detalle`, `pagos`; lanza si falta alguna.

- [ ] **Step 1: Pruebas del generador que fallan** sobre una carpeta temporal con la forma de `out/`: incluye cada pantalla en su ruta limpia (`/inicio`, sin `.html`), sus `.txt`, todo `_next/static/`, el manifiesto y los íconos; excluye `/`, `404`, `_not-found` y `sw.js`; la versión cambia si cambia el contenido de un archivo o la plantilla, y se mantiene si no cambia nada; lanza si falta `pagos.html`; `out/sw.js` no conserva marcadores.
- [ ] **Step 2: Pruebas del service worker que fallan.** Evaluar la plantilla ya rellenada con `vm`, con `caches` y `fetch` falsos:
  - instalar guarda todo con `cache: "reload"`; un 404 o una respuesta redirigida rechazan y borran la caché;
  - activar borra otras cachés `facturin-*` y respeta las ajenas;
  - no responde a POST ni a otro origen, ni a rutas del mismo origen fuera de la lista que no sean navegación;
  - `/_next/static/x.js`: copia sin tocar la red; si no está, red;
  - navegación y `.txt`: red primero (con `cache: "no-cache"`, y `redirect: "manual"` en navegación); sin red, la copia, también con `?id=` y `?_rsc=`, en una `Response` nueva (`url` vacía);
  - `HEAD` sin red: 200 sin cuerpo;
  - red colgada: a los 4000 ms (reloj falso) sale la copia;
  - navegación sin red a una página no guardada: 302 a `/inicio`.
- [ ] **Step 3:** `npx jest test/pwa` → FAIL.
- [ ] **Step 4:** Escribir plantilla y generador; `firebase.json`: encabezado `Cache-Control: no-cache` para `/sw.js`.
- [ ] **Step 5:** `npx jest test/pwa` → PASS; `npm run build -w apps/web` → existe `out/sw.js` y su lista cubre los archivos de las cuatro pantallas.
- [ ] **Step 6:** Commit `Service worker propio con la lista generada en cada compilación`.

### Task 3: Registro del service worker

**Files:** crear `src/lib/serviceWorker.ts`, `src/features/app/components/RegistroServiceWorker.tsx`; modificar `src/app/(app)/layout.tsx`; prueba `test/serviceWorker.test.ts`.

**Interfaces:** Produces: `registrarServiceWorker(produccion: boolean, navegador: Pick<Navigator, "serviceWorker"> | object): void`.

- [ ] **Step 1: Prueba que falla:** en producción registra `/sw.js` con `{ scope: "/", updateViaCache: "none" }`; en desarrollo no registra; sin `serviceWorker` no lanza; un rechazo del registro no queda sin manejar.
- [ ] **Step 2:** `npx jest test/serviceWorker` → FAIL.
- [ ] **Step 3:** Implementar; el componente lo llama en un efecto con `process.env.NODE_ENV === "production"`.
- [ ] **Step 4:** → PASS. **Step 5:** Commit `La app registra el service worker en la versión compilada`.

### Task 4: Instalar la app

**Files:** crear `src/lib/instalacion.ts`, `src/components/pwa/CapturaInstalacion.tsx`, `src/features/app/hooks/useInstalacion.ts`, `src/features/app/components/escanear/Instalar.tsx`; modificar `src/app/layout.tsx`, `escanear/Inicio.tsx`, `idiomas/es.ts`, `idiomas/en.ts`; prueba `test/instalacion.test.ts`.

**Interfaces:** Produces:
- `type EstadoInstalacion = "boton" | "ios" | "nada"`
- `crearInstalacion(ventana: VentanaInstalable): { estado(): EstadoInstalacion; suscribir(avisar: () => void): () => void; instalar(): Promise<void> }`
- `instalacionDelNavegador()`: instancia única sobre `window`, o `null` en el servidor.
- Textos `t.pwa.instalar` («Install app» / «Instalar app»), `t.pwa.instalarIOS` («To install it: tap Share, then “Add to Home Screen”.» / «Para instalarla: toca Compartir y luego «Agregar a pantalla de inicio».»).

- [ ] **Step 1: Prueba que falla:** sin evento y fuera de iPhone → `nada`; con `beforeinstallprompt` → `boton`, se llama `preventDefault` y se avisa; `instalar()` dos veces seguidas llama `prompt` una sola vez y queda `nada`, aunque la persona rechace o `prompt` lance; iPhone sin evento → `ios`; abierta como app (`display-mode: standalone` o `navigator.standalone`) → `nada` siempre; `appinstalled` → `nada`.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementar; `CapturaInstalacion` llama a `instalacionDelNavegador()` al cargar el módulo; `Instalar` va en la columna lateral de Escanear, bajo la tarjeta de lectura local.
- [ ] **Step 4:** → PASS y `npx tsc --noEmit -p apps/web/tsconfig.json`. **Step 5:** Commit `Escanear ofrece instalar la app y en iPhone explica cómo`.

### Task 5: Aviso sin conexión

**Files:** crear `src/features/app/logica/sinConexion.ts`, `src/features/app/hooks/useEnLinea.ts`; modificar `escanear/Inicio.tsx`, `idiomas/es.ts`, `idiomas/en.ts`; prueba `test/logica/sinConexion.test.ts`.

**Interfaces:** `faltaInternetParaLeer(enLinea: boolean, local: EstadoIALocal | null): boolean`. Texto `t.pwa.sinConexion` («You are offline. This device needs internet to read a photo. You can still write the data by hand.» / «Sin conexión. Este equipo necesita internet para leer una foto. Puedes escribir los datos a mano.»).

- [ ] **Step 1: Prueba que falla:** en línea → `false`; sin conexión con `activa` → `false`; sin conexión con `no-soportado`, `no-disponible`, `falta-activar` o `descargando` → `true`; con `null` (aún revisando) → `false`.
- [ ] **Step 2:** → FAIL. **Step 3:** Implementar; `PantallaInicio` llama a `useIALocal` una sola vez y se lo pasa a `PanelIALocal`.
- [ ] **Step 4:** → PASS y `tsc`. **Step 5:** Commit `Escanear avisa que sin internet no se puede leer una foto`.

### Task 6: Comprobación en el navegador

**Files:** guion en el scratchpad (no entra al repo); este plan, para anotar resultados.

- [ ] **Step 1:** `npm test` y `npm run build -w apps/web` sin errores.
- [ ] **Step 2:** Emulador de Hosting (`firebase emulators:start --only hosting --project demo-facturin`) y Chromium de Playwright con los dominios externos bloqueados (cero lecturas en la nube). Comprobar manifiesto sin errores de instalabilidad y caché completa.
- [ ] **Step 3:** Apagar el emulador y poner el navegador sin conexión: abrir las cuatro pantallas y navegar entre ellas sin recargas; Detalle con `?id=`; escribir y guardar un documento a mano; intentar leer una foto; aviso visible en ambos idiomas.
- [ ] **Step 4:** Servidor que no responde: la pantalla sale de la copia en unos 4 s.
- [ ] **Step 5:** Segunda compilación con un cambio temporal: sin recarga propia; la versión nueva entra al reabrir; se borra la caché anterior.
- [ ] **Step 6:** Corregir lo que falle (con prueba), revisar el diff completo y hacer commit.

## Resultados (28-nov)

Chromium de Playwright, vista de teléfono, contra el emulador local de Hosting, con los dominios externos bloqueados.

- Instalabilidad: sin errores de manifiesto ni de instalación; Chrome ofrece el botón.
- Sin conexión (emulador apagado): abren Escanear, Historial, Detalle y Pagos; se navega entre ellas sin recargas; un documento escrito a mano se guarda, pasa por recepción y pago, y aparece en Historial, Detalle y Pagos.
- Servidor que no responde: Escanear abre en 4,1 s; ir a Historial, 2,3 s.
- Versión nueva: no recarga la página; queda en espera, entra al reabrir y borra la caché anterior.
- Hallazgo corregido: abrir sin conexión dejaba las lecturas en la nube colgadas aunque volviera la señal (`lib/recaptcha.ts`). Comprobado con reCAPTCHA de mentira, sin tocar la nube.
- Sin comprobar: teléfono real, iPhone, lectura real en la nube y sitio publicado.

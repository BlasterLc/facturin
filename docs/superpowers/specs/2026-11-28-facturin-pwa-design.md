# Facturín como PWA: instalable y con apertura sin conexión

## Intención

La mayoría de los dueños de minimarket usaría Facturín en el teléfono. Debe poder instalarse como una app y abrirse en una bodega con mala señal.

## Metas

- Instalable en Android (Chrome) y en iPhone (agregar a la pantalla de inicio), con ícono propio y a pantalla completa. Abre directo en `/inicio`.
- Sin conexión, y después de una primera visita con conexión, abren Escanear, Historial, Detalle y Pagos, con los datos guardados en el equipo.
- Sin conexión, la app dice que leer una foto desde el teléfono necesita internet.

## Fuera de alcance

Lectura sin conexión en el teléfono, sincronizar datos entre equipos, notificaciones, envíos en segundo plano, recibir fotos desde "Compartir" y reducir el tamaño de la foto (primero se mide en un teléfono real).

## Condiciones

- Next.js con exportación estática, publicado en Firebase Hosting (`cleanUrls`).
- Sin dependencias nuevas.
- Textos en inglés (por defecto) y español.
- No cambia el consentimiento: nada sale a la nube sin permiso.

## Alternativas

| Opción | A favor | En contra | Decisión |
|---|---|---|---|
| Solo manifiesto e íconos | Mínimo trabajo | Sin internet no abre | Descartada |
| Manifiesto y service worker propio | Abre sin conexión y se controla entero | Hay que cuidar las versiones en caché | **Elegida** |
| Librería Serwist | Automatiza la caché | Dependencia nueva, sin probar con esta configuración | Descartada por plazo |

## Cómo

**Manifiesto.** Nombre `Facturín`, `start_url` `/inicio`, `scope` `/`, `display` `standalone`, colores del tema, textos en inglés (el manifiesto admite un solo idioma).

**Íconos.** PNG de 192 y 512 px, uno de 512 px con margen para recorte (*maskable*) y el de 180 px para iPhone, generados a partir de la mascota del logo.

**Service worker.**

- Al instalarse guarda las pantallas de la app y sus archivos, incluidos los `.txt` que Next pide al cambiar de pantalla. La lista se genera en cada compilación.
- Páginas y archivos `.txt`: primero la red, y la copia guardada si no hay conexión.
- Archivos de `/_next/static/` (llevan huella en el nombre): primero la copia guardada.
- No intercepta peticiones a otros dominios (Firebase, reCAPTCHA, el modelo).
- Una versión nueva entra al volver a abrir la app. No recarga la página por su cuenta, para no perder una lectura sin guardar.
- Solo se registra en la versión compilada, no en desarrollo.
- Hosting sirve el service worker sin caché.

**Instalar.** En Escanear aparece un botón "Instalar app" cuando el navegador lo permite. En iPhone, una indicación corta: Compartir y "Agregar a pantalla de inicio". Nada de esto aparece si la app ya está instalada.

## Cómo se comprueba

1. Pruebas existentes y compilación sin errores.
2. En Chrome con la red desconectada: las cuatro pantallas abren y se puede navegar entre ellas.
3. Comprobar si escribir un documento a mano funciona sin conexión; si no, corregirlo o declararlo.
4. Publicar e instalar en un teléfono real; sacar una foto, leerla y medir cuánto tarda.
5. Publicar un segundo cambio y confirmar que el teléfono toma la versión nueva.

## Queda a criterio de quien construye

Forma del script que genera la lista de archivos, nombres de las cachés, ubicación exacta del botón y cómo se generan los PNG.

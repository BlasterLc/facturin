# Pendientes tras el proyecto base

Lista de lo que quedó sin hacer al terminar el plan del proyecto base. Salió de las revisiones por tarea y de la revisión final de la rama. Lo que **sí** se arregló (ola final) no aparece aquí.

## Actualización 26-nov: pantallas

**Implementado en código, sin verificar en navegador** (rama `pantallas-recepcion-pagos`, commits f767b81..HEAD; detalle en la sección 10.4 de la guía de pantallas): resultado al guardar, antes de firmar y falta algo, pago y precios, pestaña Pagos, Historial, Detalle e Inicio con avisos, mensaje al proveedor, selector de idioma y textos en ambos idiomas. Los cuatro fallos del 24-nov también están corregidos en código.

**Pendiente:**

- (a) **Recorrido manual en un navegador real**, en 390 y 1280 px, en español e inglés: factura → resultado → antes de firmar → pago → guardado; boleta directa a guardado; factura sin ítems; Detalle → Contar / Cambiar plazo / Ver precios; guardado pasadas las 21:00.
- (b) **Comparación visual con los tableros del diseño.** Nadie la hizo: los tableros ya no eran legibles para algunos subagentes.
- (c) **Tableros omitidos a propósito:** "Deshacer" y "N unidades" en alzas, enlace "Elegir plazo" en Pagos, línea "Hoy es" y toast de deshacer.
- (d) **Monto aproximado:** la pantalla muestra "con IVA", pero los tableros dicen "sin impuestos". Decidir cuál manda.
- (e) **Selector de idioma en móvil:** el diseño lo muestra solo en Inicio; hoy está visible en todas las pantallas con navegación.
- (f) El resto de los pendientes anteriores sigue igual.

## Actualización 24-nov: inteligencia de costos

Hecho en el núcleo y la app (plan `docs/superpowers/plans/2026-11-24-facturin-inteligencia-de-costos.md`): alertas de alza con margen y precio sugerido, facturas repetidas, libro de precios local (IndexedDB v2), catálogo de mensajes en inglés y español, Remote Config e idioma por defecto en inglés. La API para las pantallas está en la sección 9 de la guía de pantallas. **Quedan fuera de ese plan:** las pantallas (Augusto), crear los parámetros en la consola de Remote Config, PWA y cámara, validar HEIC/WEBP, facturas exentas, aviso de baja resolución, documentos reales, despliegue en Hosting con App Check obligatorio, limpieza del historial y del token de depuración antes de hacer público el repo, README y Devpost en inglés, y el video al final. El punto 4 de "Antes de la demo" (cableado) ya está resuelto en `apps/web/src/lib/controlador.ts`.

## Antes de la demo (verificaciones que solo se pueden hacer con Chrome y Firebase reales)

1. **Paso 5 de la Tarea 8 (manual, en Google Chrome):** abrir la app (`npm run dev -w apps/web`, con `apps/web/.env.local` copiado desde `.env.example`), confirmar el estado real de Gemini Nano, que la consola imprime el debug token de App Check y que el botón "Activar IA local" crea la sesión. Registrar el debug token en la consola de Firebase (App Check → Administrar tokens de depuración).
2. **Una llamada real a la nube:** confirmar que `responseJsonSchema` funciona con el schema del documento y que `gemini-3.5-flash-lite` es el modelo vigente. Ambos están anotados como **no confirmados** en `docs/superpowers/notes/firebase-ai-api.md`.
3. **`next build` en un entorno limpio** y comprobar el resultado en `apps/web/out`.
4. **Cableado de la app:** nada en `apps/web` crea todavía el proveedor ni el controlador. Falta un módulo cliente que haga `crearControladorFlujo({ proveedor: crearProveedorFirebase(inicializarFirebase().ai), repositorio: crearRepositorioIndexedDB() })`, creado de forma perezosa dentro de un efecto, y las pantallas (a cargo de Augusto).
5. **Firebase:** activar la verificación obligatoria de App Check, desplegar en Hosting, hacer el repo público (y limpiar antes el historial: el folio de una factura real quedó en el historial de dos commits de `main`).

## Producto

- **Imagen que no es JPEG/PNG** (HEIC, WEBP): hoy falla en local, se convierte en `lectura-fallida` y se pide consentimiento para la nube, donde vuelve a fallar. Validar el tipo antes de leer y dar un error no reintentable.
- **Facturas exentas (DTE 34)** y **boletas con exento o ILA:** el validador las marca como "no cuadra" (el spike hace lo mismo). Se ajusta con las 15–20 facturas reales.
- **Contadores 🔒/☁️ del panel** fijos en 0: conectarlos a `contarPorProcedencia()`.
- **Variables de entorno:** `measurementId`, `authDomain` y `storageBucket` son obligatorias aunque AI Logic no las necesita.
- **Categoría:** el schema de la nube no restringe `categoria` con un enum; una categoría con tilde ("Alimentación") se convierte en `"otro"`. Las pantallas deben ofrecer la lista fija.
- **Guardar la imagen del documento en el historial:** el tipo la admite como opcional; el flujo no la guarda. Decisión de privacidad del equipo.
- **Botón "Escanear documento"** de la sección 3.1: pertenece al plan de pantallas.

## Endurecimiento menor (no urgente)

- **Validación:** tests de límite de las tolerancias (diferencia de 2 en IVA/total falla; suma `max(1, n)`); test aislado del chequeo de total en `sugerirNeto`.
- **Normalizadores:** tests de ramas extra (`-` solo, `1.234,5`, RUT con `K`).
- **`tablaAItems`:** aserciones más fuertes (`toContain("La fila 2 tiene 2 celdas")`), forma del resultado ante entrada malformada, exclusión de BRUTO. Aún no la usa ningún código (es la base de la lectura por zonas).
- **`leerDocumento`:** documentar o decidir qué hace si `disponibleLocal()` lanza; tests del orden de destinos en `lectura-fallida` y de `disponibleLocal` rechazando.
- **Adaptador de Firebase:** conservar el error de `JSON.parse` como `cause`; errores del SDK de la ruta local llegan en inglés; test de `MODELO_NUBE` tautológico; no leer `arrayBuffer` si la señal ya llegó abortada (trabajo en balde, no envía nada); el guard del adaptador lee una propiedad no tipada del SDK (`chromeAdapterFactory`): si la renombran, bloquea las lecturas locales (falla seguro).
- **App web:** test de la puerta del debug token de App Check (que no se active con `NODE_ENV=production`) y de que `estadoIALocal("downloading")` devuelve `puedeActivar: true`; cancelación al desmontar y timeout para descargas atascadas; errores de `LanguageModel.create` en español; `console.warn` en `leerDisponibilidad`.
- **CSV:** tests con línea exacta en lugar de `toContain`; comillas en modo `","`.
- **Repositorio IndexedDB:** envolver `imagen.arrayBuffer()` en `ErrorAlmacenamiento`; `listar` carga y ordena en memoria (los índices no se usan); tests de `guardar` concurrentes, de `cause` y de fallo de transacción tras abrir.
- **Controlador del flujo:** test del `catch` tras cancelar y aserciones negativas más robustas; un listener que cancela dentro de la notificación; notificaciones re-entrantes fuera de orden; `estado()` devuelve objetos internos mutables (congelar o documentar como solo lectura).
- **Config:** `agentRules: false` en `next.config.ts` está fuera del brief; `@types/node` en el núcleo permite usar APIs de Node sin aviso (vigilar en revisiones).

## Decisiones que las pantallas deben respetar

- `procesar` desde `revision` **descarta** las ediciones sin guardar: confirmar antes con el usuario.
- La entrada manual lleva `lectura: "manual"`: no mostrar "la lectura cuadra" en un formulario vacío.
- Reintentar una lectura en la nube vuelve a pedir consentimiento (es lo correcto).

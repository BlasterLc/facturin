# Pantallas de resultado, recepción y pagos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Llevar a `apps/web` las pantallas nuevas del diseño (resultado al guardar, antes de firmar, falta algo, mensaje al proveedor, pago y precios, pestaña Pagos), los ajustes a Inicio, Historial y Detalle, y el selector de idioma, sobre los hooks que ya existen.

**Architecture:** La lógica ya está hecha y probada (`features/app/hooks`, `features/app/logica`, `@facturin/core`). Las pantallas solo dibujan: cada una es un componente que recibe un `id` y usa su hook, para poder montarse desde Escanear y desde Detalle. Lo poco que falta de lógica (avisos de Inicio, marca de recepción, texto de vencimiento, lectura de cantidades) son funciones puras con prueba en `test/logica`. El estilo sale de los tokens que ya están en `src/styles/tema.css`.

**Tech Stack:** Next.js 16 (export estático), React 19, Tailwind 4, lucide-react, Jest + ts-jest (entorno `node`, sin testing-library).

**Spec:**
- Diseño visual (fuente de verdad de lo que se ve): las maquetas del diseño aprobado. El diseño sigue cambiando: **relee el tablero al empezar cada tarea**.
- Reglas de comportamiento: `docs/superpowers/specs/2026-11-25-facturin-recepcion-y-pagos-design.md` (secciones 5 a 7) y `docs/superpowers/specs/2026-11-23-facturin-api-para-pantallas.md` (secciones 9 a 11).

## Global Constraints

- El celular (390 px) es el caso principal; el escritorio se mide a 1280 px sin scroll horizontal.
- Las pantallas **solo dibujan**: no importan repositorios ni cálculos; usan los hooks de la sección 11 de la guía (`useResultadoGuardado`, `useRecepcion`, `usePago`, `usePagos`, `useExportarExcel`, `useTextos`).
- Toda cadena nueva va en `features/app/idiomas/es.ts` **y** `en.ts` (si falta una clave en inglés no compila). El inglés es el idioma por defecto.
- Las acciones que guardan deshabilitan su botón mientras `guardando`; si `falloGuardar`, muestran `t.comun.errorGuardar` y conservan lo marcado.
- "La app sugiere, nunca aplica": ningún precio ni plazo se guarda sin que la persona lo confirme.
- Tono de pesos y acciones, no de dashboard. Montos con `pesos()` de `lib/formato.ts`.
- Una factura repetida es un aviso, nunca bloquea.
- Boletas y "otro" no pasan por recepción ni por pago (`aplica === false`) y no aparecen en Pagos.
- Fechas "de hoy" siempre con `fechaLocal(new Date())` de `@facturin/core`, nunca UTC.
- El monto faltante se rotula siempre como aproximado y no cambia el total.
- El mensaje al proveedor advierte que no reemplaza el reclamo formal (8 días corridos desde que el SII recibe la factura) y no calcula fecha límite.
- Commits en español, con el trailer `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Verificación de tipos: `npx tsc --noEmit -p apps/web/tsconfig.json`. Pruebas: `npm test -w apps/web`. Servidor de revisión: `npm run dev -w apps/web` (http://localhost:3000, ya instalado con `.env.local`).

## Review Focus

1. **Factura sin ítems o línea sin cantidad** en Antes de firmar: solo "Llegó todo" / "Revisar después", y en la línea solo "llegó" / "no llegó"; nunca debe llamarse `marcar` con una cantidad que haga lanzar `RangeError`. (Tarea 5.)
2. **Cantidad escrita a mano** vacía, negativa, decimal, texto o mayor a lo facturado: se corrige al rango o se ignora, sin romper el conteo. (Tarea 2, `parsearCantidad`.)
3. **Doble clic y fallo de almacenamiento** en Guardar, Confirmar plazo y Marcar pagada: un solo guardado, y lo marcado sigue en pantalla para reintentar. (Tareas 4, 5, 7, 9; paso de verificación manual.)
4. **Documento inexistente, `id` nulo o historial ilegible**: estados "no encontrado" y "no se pudo leer" con reintento, en vez de pantalla en blanco. (Tareas 4, 5, 7, 9.)
5. **Fechas en el borde del día y del mes**: vencimiento que cruza fin de mes, "vence hoy" y "venció ayer", y "Guardado" después de las 21:00 en Chile (donde UTC ya es el día siguiente). (Tarea 2, `diasHasta`; Tarea 8.)

---

## Modelos y esfuerzo por tarea

Objetivo: gastar lo menos posible. **Ningún Opus implementa, ejecuta ni revisa.** El trabajo lo hacen subagentes Sonnet (`model: "sonnet"`, hoy Sonnet 5.5) y, en los lotes mecánicos 1, 8 y 10, Haiku (`model: "haiku"`, hoy Haiku 5.5, $0,10 / $0,50 por millón de tokens). Las revisiones siempre son Sonnet. Lo que se ajusta por tarea es el esfuerzo (`effort`) y si hay revisión propia.

Por qué Sonnet 5.5 y no una versión anterior (precios de la API por millón de tokens, entrada / salida, al 2026-11-03): Sonnet 5.5 cuesta $2 / $10, con lecturas de caché a $0,10; Sonnet 5 cuesta lo mismo, $2 / $10; Sonnet 4.6 cuesta $3 / $15, un 50 % más. Las versiones anteriores no ahorran, y una menos capaz puede necesitar más reintentos, que encarecen cada tarea terminada.

**Reglas de ahorro:**
- **Quien orquesta tampoco es Opus.** Antes de ejecutar, cambia la sesión con `/model sonnet`. La sesión solo reparte tareas, lee los informes y hace los commits; no escribe código.
- **Lotes:** las tareas pequeñas que tocan los mismos archivos van en un solo subagente, para no pagar dos veces el arranque en frío. Lotes: {1}, {2, 3}, {4}, {5, 6}, {7}, {8}, {9}, {10}, {11}, {12, 13} y {14}.
- **Revisión:** un solo revisor Sonnet por lote, que mira a la vez el cumplimiento de la especificación y la calidad. Se omite donde el riesgo es bajo y lo cubre la revisión final.
- **Contexto mínimo:** cada subagente recibe solo su tarea, las secciones "Global Constraints" y "Review Focus", y los tableros que su tarea nombra, no el plan entero ni la conversación.
- **Si un subagente falla dos veces** en la misma tarea, sube un nivel de esfuerzo; si es Haiku y sigue fallando, pasa a Sonnet. Nunca se cambia a Opus.

| Lote | Tareas | Implementa | Esfuerzo | Revisión | Por qué |
|---|---|---|---|---|---|
| 1 | 1. Navegación, idioma y configuración remota | **Haiku** | low | ninguna (final) | Cambio acotado de navegación y textos; `tsc` lo atrapa. |
| 2 | 2. Funciones puras y 3. `useAvisos` | Sonnet | medium | Sonnet, low | TDD con valores fijos; el revisor solo confirma que las pruebas cubren los bordes de fecha. |
| 3 | 4. Resultado al guardar | Sonnet | medium | Sonnet, medium | Siete variantes y la regla de "primera factura", con un dato nuevo en `cargarResultadoGuardado`. |
| 4 | 5. Antes de firmar y Falta algo, y 6. Mensaje | Sonnet | high | Sonnet, medium | Es donde hay más reglas: líneas sin cantidad, rangos, monto aproximado y aviso legal. |
| 5 | 7. Pago y precios | Sonnet | medium | Sonnet, medium | Preselección y reglas de recordar el plazo; un error guarda un vencimiento equivocado. |
| 6 | 8. Recorrido tras guardar | Sonnet | medium | Sonnet, medium | Integra cuatro componentes en `Escanear`; un fallo rompe el flujo principal. |
| 7 | 9. Pestaña Pagos | Sonnet | medium | Sonnet, low | La lógica ya viene del hook; el riesgo está en sumar copias o filas sin total. |
| 8 | 10. Inicio e Historial | **Haiku** | low | Sonnet, low | Dibujar datos ya calculados. |
| 9 | 11. Detalle | Sonnet | medium | Sonnet, medium | Reúne componentes y corrige el texto de los montos. |
| 10 | 12. Textos en ambos idiomas y 13. Desborde | **Haiku** | low | Sonnet, low | Trabajo mecánico y voluminoso; `tsc` exige todas las claves. |
| 11 | 14. Verificación final | Sonnet | medium | — | Ejecuta pruebas, `tsc`, build y el recorrido, y hace una revisión de toda la rama en lugar del revisor Opus habitual. |

---

## File Structure

| Archivo | Responsabilidad |
|---|---|
| `src/features/app/lib/cantidad.ts` (nuevo) | `parsearCantidad`: texto del campo de conteo → entero en rango o `null`. |
| `src/features/app/lib/recepcion.ts` (nuevo) | `estadoRecepcion`: marca de recepción de un registro. |
| `src/features/app/lib/vencimiento.ts` (nuevo) | `diasHasta`: días entre hoy y un vencimiento. |
| `src/features/app/logica/avisos.ts` (nuevo) | `avisosDe`: avisos de Inicio a partir del historial. |
| `src/features/app/hooks/useAvisos.ts` (nuevo) | Carga el historial y entrega `avisosDe(...)`. |
| `src/features/app/components/SelectorIdioma.tsx` (nuevo) | Selector Español / English. |
| `src/features/app/components/flujo/ResultadoGuardado.tsx` + `TarjetaAlza.tsx` (nuevos) | Pantalla 1 del recorrido. |
| `src/features/app/components/flujo/AntesDeFirmar.tsx` + `FaltaAlgo.tsx` + `MensajeProveedor.tsx` (nuevos) | Pantallas 2, 3 y 4. |
| `src/features/app/components/flujo/PagoYPrecios.tsx` (nuevo) | Pantalla 5. |
| `src/features/app/components/flujo/PostGuardado.tsx` (nuevo) | Encadena los pasos tras guardar una factura. |
| `src/features/app/components/pagos/Pagos.tsx` + `app/(app)/pagos/page.tsx` (nuevos) | Pestaña Pagos. |
| `Marco.tsx`, `rutas.ts`, `Escanear.tsx`, `Cierres.tsx`, `Inicio.tsx`, `Historial.tsx`, `Detalle.tsx`, `Revision.tsx` (existentes) | Se modifican en las tareas que los nombran. |

Las rutas de los componentes son relativas a `apps/web/`.

---

### Task 1: Navegación con Pagos, selector de idioma y configuración remota

**Files:**
- Create: `apps/web/src/features/app/components/SelectorIdioma.tsx`, `apps/web/src/app/(app)/pagos/page.tsx`
- Modify: `apps/web/src/features/app/rutas.ts`, `apps/web/src/features/app/components/Marco.tsx`, `apps/web/src/app/(app)/layout.tsx`
- Modify: `apps/web/src/features/app/idiomas/es.ts`, `en.ts` (claves `idioma`)

**Interfaces:**
- Produces: `RUTA_PAGOS = "/pagos"`; `Seccion` pasa a `"escanear" | "historial" | "pagos"`; `<SelectorIdioma />` (sin props); los textos de la navegación salen de `t.navegacion` (ya existe).

Boards: `Main.dc.html` (barra inferior de 3 pestañas y selector arriba a la derecha), `Desktop-Inicio.dc.html` (barra superior).

- [ ] **Step 1:** Agrega `RUTA_PAGOS` y la pestaña Pagos (icono `CreditCard` de lucide) a `SECCIONES` en `Marco.tsx`, con `grid-cols-3` en la barra inferior; los rótulos salen de `useTextos().t.navegacion`.
- [ ] **Step 2:** Crea `SelectorIdioma` con un `<select>` accesible (etiqueta oculta `t.idioma.etiqueta`, opciones "Español" / "English") que llama `cambiar` de `useTextos()`. Agrega las claves `idioma: { etiqueta }` a `es.ts` y `en.ts`. Colócalo en el encabezado de escritorio de `Marco` y, en celular, arriba a la derecha de Inicio (como en `Main.dc.html`).
- [ ] **Step 3:** Crea `app/(app)/pagos/page.tsx` que renderiza `<Marco seccion="pagos"><Contenido><Titulo>{t.pagos.titulo}</Titulo></Contenido></Marco>` como cáscara (la reemplaza la Tarea 9).
- [ ] **Step 4:** En un componente cliente montado desde `app/(app)/layout.tsx`, llama `cargarConfigRemota()` una vez al abrir (sin esperar ni bloquear la pantalla).
- [ ] **Step 5:** Verifica: `npx tsc --noEmit -p apps/web/tsconfig.json` sin errores; en http://localhost:3000/inicio la barra muestra Escanear, Historial y Pagos, cambiar el idioma cambia esos rótulos sin recargar, y `/pagos` abre.
- [ ] **Step 6:** Commit `Pestaña Pagos en la navegación, selector de idioma y configuración remota al abrir`.

---

### Task 2: Funciones puras de presentación (con pruebas)

**Files:**
- Create: `apps/web/src/features/app/lib/cantidad.ts`, `lib/recepcion.ts`, `lib/vencimiento.ts`, `logica/avisos.ts`
- Test: `apps/web/test/logica/presentacion.test.ts`

**Interfaces:**
- Produces:
  - `parsearCantidad(texto: string, maximo: number | null): number | null`
  - `type EstadoRecepcion = "por-recibir" | "con-faltantes" | "recibida"`; `estadoRecepcion(registro: RegistroDocumento): EstadoRecepcion | null` (`null` si no es factura)
  - `diasHasta(vencimiento: string, hoy: string): number` (ambos `aaaa-mm-dd`; negativo si ya venció)
  - `interface Avisos { porRecibir: number; pagosUrgentes: number; vencidas: number; totalUrgente: number }`; `avisosDe(registros: RegistroDocumento[], hoy: string): Avisos`
- Consumes: `resumenPagos(registros, hoy): ResumenPagos` de `@facturin/core`; `datos.ts` de `test/logica` para armar registros.

- [ ] **Step 1: Escribe las pruebas que fallan** en `test/logica/presentacion.test.ts`, con estas aserciones:
  - `parsearCantidad("", 10) === null`; `("abc", 10) === null`; `("-3", 10) === 0`; `("99", 10) === 10`; `("2,7", 10) === 2`; `("2.7", 10) === 2`; `("7", null) === 7`.
  - `estadoRecepcion` de una factura sin `recepcion` es `"por-recibir"`; con `diferencias: []` es `"recibida"`; con una diferencia es `"con-faltantes"`; de una boleta es `null`.
  - `diasHasta("2026-12-21", "2026-11-21") === 30`; `diasHasta("2026-03-01", "2026-02-28") === 1` (cruce de mes); `diasHasta("2026-11-20", "2026-11-21") === -1`; `diasHasta("2026-11-21", "2026-11-21") === 0`.
  - `avisosDe`: con dos facturas sin recepción, una boleta sin recepción (no cuenta), una factura vencida y una que vence en 3 días, devuelve `porRecibir: 2`, `pagosUrgentes: 2`, `vencidas: 1` y `totalUrgente` igual a la suma de sus totales; una copia repetida no suma; una pagada no suma.
- [ ] **Step 2:** Ejecuta `npm test -w apps/web -- presentacion` y comprueba que falla por módulos inexistentes.
- [ ] **Step 3:** Implementa las cuatro funciones. `diasHasta` compara fechas como UTC a medianoche (`Date.UTC`) para que el horario de verano no altere el resultado; `avisosDe` usa `resumenPagos` (vencidas + próximas, ignorando `repetida`).
- [ ] **Step 4:** Ejecuta la misma prueba y comprueba que pasa; luego `npm test -w apps/web` completo en verde.
- [ ] **Step 5:** Commit `Funciones de presentación: cantidades, marca de recepción, días al vencimiento y avisos`.

---

### Task 3: Hook `useAvisos` y textos de vencimiento

**Files:**
- Create: `apps/web/src/features/app/hooks/useAvisos.ts`
- Modify: `apps/web/src/features/app/idiomas/es.ts`, `en.ts` (claves `avisos` y `vencimiento`)

**Interfaces:**
- Produces: `useAvisos(): { avisos: Avisos | null; cargando: boolean; falloCargar: boolean; recargar: () => void }`; `t.vencimiento.venceEn(n: number): string`, `t.vencimiento.vencioHace(n: number): string`, `t.vencimiento.venceHoy: string`, `t.vencimiento.venceManana: string`; `t.avisos.porRecibir(n: number): string`, `t.avisos.cuentaAntesDeFirmar: string`, `t.avisos.pagosUrgentes(n: number): string`, `t.avisos.detallePagos(vencidas: number, total: string): string`.
- Consumes: `avisosDe`, `useCarga`, `obtenerRepositorio`, `fechaLocal`.

- [ ] **Step 1:** Implementa `useAvisos` con `useCarga` (patrón de `usePagos.ts`): lista el historial y devuelve `avisosDe(registros, fechaLocal(new Date()))`.
- [ ] **Step 2:** Agrega las claves de texto como funciones, con singular y plural correctos en ambos idiomas (`"1 factura por recibir"` / `"2 facturas por recibir"`; `"vence en 1 día"` / `"vence en 3 días"`; equivalentes en inglés).
- [ ] **Step 3:** Verifica `npx tsc --noEmit -p apps/web/tsconfig.json` y `npm test -w apps/web` en verde.
- [ ] **Step 4:** Commit `Hook de avisos y textos de vencimiento`.

---

### Task 4: Resultado al guardar

**Files:**
- Create: `apps/web/src/features/app/components/flujo/ResultadoGuardado.tsx`, `flujo/TarjetaAlza.tsx`
- Modify: `es.ts`, `en.ts` (extiende `t.resultado`)

**Interfaces:**
- Produces: `ResultadoGuardado({ id, paso, onSeguir }: { id: string; paso?: { actual: number; total: number }; onSeguir: () => void })`; `TarjetaAlza({ alerta, ignorada, onIgnorar, onGuardarPrecio, guardando }: { alerta: AlertaAlza; ignorada: boolean; onIgnorar: () => void; onGuardarPrecio: (precio: number) => Promise<boolean>; guardando: boolean })`.
- Consumes: `useResultadoGuardado(id)` (`resultado`, `guardarPrecio`, `cargando`, `noEncontrado`, `falloCargar`, `recargar`, `guardando`, `falloGuardar`); `EntradaMonto` de `Campos.tsx`; `mensajeDe` del núcleo para textos de alerta.

Boards: `Movil-Resultado*.dc.html` (normal, repetida, sin precio, sin alzas, primera, cargando, error) y `Desktop-Resultado.dc.html`.

- [ ] **Step 1:** Implementa `ResultadoGuardado` con todas las variantes de los tableros: aviso de repetida arriba (`resultado.repetida`), tarjetas de alza de mayor a menor (el orden ya viene del hook), "Sin alzas" cuando hay facturas anteriores y ninguna subió, "Desde la próxima factura comparamos los precios" cuando no hay facturas anteriores del proveedor, y los estados cargando, no encontrado y fallo de lectura con reintento. Distingue "sin alzas" de "primera factura" con lo que el hook entrega (si `alertas` está vacío y no hay facturas anteriores del mismo `rutEmisor` en el historial, es la primera; el implementador decide cómo obtener ese dato sin importar repositorios en la pantalla, añadiéndolo al resultado de `cargarResultadoGuardado` si hace falta y cubriéndolo con una prueba en `test/logica/resultadoGuardado.test.ts`).
- [ ] **Step 2:** Implementa `TarjetaAlza`: producto, costo anterior → nuevo, diferencia en pesos y porcentaje, margen antes/ahora. Si `alerta.margen === null`, pregunta el precio de venta una vez (`t.resultado.preguntaPrecio`, con IVA); si hay margen y `precioSugerido !== null`, muestra "Vender a $X" que llama `onGuardarPrecio(precioSugerido)`; "Ignorar" oculta la tarjeta solo hasta salir de la pantalla (estado local). El botón de guardar se deshabilita con `guardando`.
- [ ] **Step 3:** Agrega a `t.resultado` los textos que falten (sin alzas, primera factura, repetida con regla, seguir) en ambos idiomas.
- [ ] **Step 4:** Verifica `tsc`; monta temporalmente el componente en una página de prueba o desde Escanear y compáralo con cada tablero a 390 y 1280 px (todas las variantes); confirma que un doble clic en "Vender a $X" guarda una sola vez.
- [ ] **Step 5:** Commit `Pantalla de resultado al guardar con alzas, margen y factura repetida`.

---

### Task 5: Antes de firmar y Falta algo

**Files:**
- Create: `apps/web/src/features/app/components/flujo/AntesDeFirmar.tsx`, `flujo/FaltaAlgo.tsx`
- Modify: `es.ts`, `en.ts` (extiende `t.recepcion`)

**Interfaces:**
- Produces: `AntesDeFirmar({ id, paso, onTerminar }: { id: string; paso?: { actual: number; total: number }; onTerminar: (resultado: "recibida" | "despues") => void })`. Dentro alterna tres vistas con estado local: conteo, `FaltaAlgo` y `MensajeProveedor` (Tarea 6). `FaltaAlgo({ r, onVolver, onMensaje }: { r: ReturnType<typeof useRecepcion>; onVolver: () => void; onMensaje: () => void })`.
- Consumes: `useRecepcion(id)` (`aplica`, `lineas`, `marcar`, `llegoTodo`, `guardar`, `totalAproximado`, `repetida`, `mensaje`, estados comunes); `parsearCantidad` (Tarea 2).

Boards: `Movil-AntesDeFirmar*.dc.html` (normal, sin ítems, guardando, error), `Movil-FaltaAlgo*.dc.html`, `Desktop-AntesDeFirmar.dc.html`, `Desktop-FaltaAlgo.dc.html`.

- [ ] **Step 1:** Implementa `AntesDeFirmar`: aviso de repetida y de si las cuentas cuadran arriba; lista de productos para marcar uno a uno (ayuda para contar; al marcar todos equivale a "Llegó todo"); botones "Llegó todo" (llama `r.llegoTodo()` y, si devuelve `true`, `onTerminar("recibida")`) y "Revisar después" (no llama a nada, `onTerminar("despues")`); acceso a "Falta algo". Si `!r.aplica`, no renderiza la recepción y avisa. Sin ítems: solo esos dos botones.
- [ ] **Step 2:** Implementa `FaltaAlgo`: por línea contable, botones − / + y campo numérico (usa `parsearCantidad(texto, l.facturado)` y llama `r.marcar` solo con un número válido) más selector "Faltó / Llegó dañado"; en líneas `sinCantidad`, solo "Llegó / No llegó" (`marcar(indice, 1|0, motivo)`); monto aproximado por línea y total rotulado como aproximado (sin cifra si `montoAproximado === null`); aviso "Anótalo en la factura antes de firmar"; botón "Guardar conteo" (`r.guardar()`) y acceso al mensaje.
- [ ] **Step 3:** Cubre guardando (botón deshabilitado con `r.guardando`), `r.falloGuardar` con `t.comun.errorGuardar` conservando lo marcado, y cargando, no encontrado y fallo de lectura con `r.recargar`.
- [ ] **Step 4:** Agrega los textos faltantes a `t.recepcion` en ambos idiomas.
- [ ] **Step 5:** Verifica `tsc`; compara con cada tablero a 390 y 1280 px; pruebas manuales: factura sin ítems solo muestra dos botones; escribir `-3`, `abc`, vacío y `999` en una línea no rompe y deja un valor en rango; el doble clic en "Llegó todo" guarda una vez.
- [ ] **Step 6:** Commit `Pantallas Antes de firmar y Falta algo con conteo, faltantes y monto aproximado`.

---

### Task 6: Mensaje al proveedor

**Files:**
- Create: `apps/web/src/features/app/components/flujo/MensajeProveedor.tsx`
- Modify: `AntesDeFirmar.tsx` (monta la vista), `es.ts`, `en.ts` (`t.recepcion` ya trae `mensaje`, `compartir`, `copiar`, `copiado`, `avisoReclamo`)

**Interfaces:**
- Produces: `MensajeProveedor({ mensaje, onVolver }: { mensaje: string; onVolver: () => void })`.
- Consumes: `useRecepcion(id).mensaje` (cadena armada por código; `""` sin diferencias).

Boards: `Movil-Mensaje.dc.html`, `Desktop-Mensaje.dc.html`.

- [ ] **Step 1:** Implementa `MensajeProveedor`: `<textarea>` editable inicializado con `mensaje` (el texto editado vive en estado local y no se reescribe si `mensaje` cambia de idioma una vez tocado), botón "Copiar" siempre (`navigator.clipboard.writeText`, con aviso "Copiado" y manejo del rechazo sin romper) y "Compartir" solo si existe `navigator.share` (un `AbortError` por cancelar no muestra error); advertencia `t.recepcion.avisoReclamo` siempre visible.
- [ ] **Step 2:** Si `mensaje === ""`, no se ofrece (no hay diferencias): `AntesDeFirmar` no muestra el acceso.
- [ ] **Step 3:** Verifica `tsc`; compara con los dos tableros; probando en un navegador sin `navigator.share` queda solo "Copiar".
- [ ] **Step 4:** Commit `Mensaje al proveedor editable, con copiar y compartir`.

---

### Task 7: Pago y precios

**Files:**
- Create: `apps/web/src/features/app/components/flujo/PagoYPrecios.tsx`
- Modify: `es.ts`, `en.ts` (extiende `t.pago`)

**Interfaces:**
- Produces: `PagoYPrecios({ id, paso, onTerminar }: { id: string; paso?: { actual: number; total: number }; onTerminar: () => void })`.
- Consumes: `usePago(id)` (`aplica`, `sugerencia`, `opcion`, `elegir`, `fecha`, `cambiarFecha`, `yaPagada`, `cambiarYaPagada`, `resuelto`, `puedeConfirmar`, `confirmar`, estados comunes).

Boards: `Movil-Pago*.dc.html` (normal, contado, sin emisión, guardando, error), `Desktop-Pago.dc.html`. El tablero no incluye tarjetas de precios: los precios de venta se resuelven en la Tarea 4.

- [ ] **Step 1:** Implementa la pantalla: tarjeta de sugerencia según `sugerencia.origen` (factura, condición, proveedor; textos `t.pago.segun*`) con "Usar" y "Elegir otro"; selector Contado / 30 / 60 / Otra fecha (`elegir`); línea "Vence …" desde `resuelto.vencimiento`; campo de fecha cuando `resuelto.pideFecha` (incluye el caso sin fecha de emisión, con su explicación); casilla "Ya la pagué" solo si `resuelto.ofreceYaPagada`; nota "Recordaremos este plazo" salvo que la fecha se haya elegido a mano.
- [ ] **Step 2:** Botón "Confirmar" deshabilitado salvo `puedeConfirmar`, con "Guardando…" mientras `guardando`; si `confirmar()` devuelve `true`, llama `onTerminar()`. "Saltar por ahora" llama `onTerminar()` sin guardar y avisa que queda sin plazo. Cubre error de guardado conservando lo elegido, y cargando, no encontrado y fallo de lectura.
- [ ] **Step 3:** Agrega los textos faltantes de `t.pago` en ambos idiomas.
- [ ] **Step 4:** Verifica `tsc`; compara con cada tablero a 390 y 1280 px; con una factura con vencimiento impreso, el plazo preseleccionado coincide con la sugerencia.
- [ ] **Step 5:** Commit `Pantalla de pago: plazo, vencimiento y recordatorio por proveedor`.

---

### Task 8: Encadenar el recorrido tras guardar y corregir "Guardado"

**Files:**
- Create: `apps/web/src/features/app/components/flujo/PostGuardado.tsx`
- Modify: `apps/web/src/features/app/components/escanear/Escanear.tsx` (caso `guardado`), `escanear/Cierres.tsx` (`PantallaGuardado`)
- Modify: `es.ts`, `en.ts` (textos de Guardado)

**Interfaces:**
- Produces: `PostGuardado({ id, registro, onOtro }: { id: string; registro: RegistroDocumento | null; onOtro: () => void })`. Pasos: facturas → `ResultadoGuardado` (1 de 3) → `AntesDeFirmar` (2 de 3) → `PagoYPrecios` (3 de 3) → `PantallaGuardado`; boletas y "otro" → `PantallaGuardado` directo.
- Consumes: los tres componentes anteriores; `useRecepcion(id).aplica` / `registro.documento.tipoDocumento`.

Boards: `Movil-Guardado.dc.html`, `Desktop-Guardado.dc.html`, y el recorrido de izquierda a derecha del lienzo.

- [ ] **Step 1:** Implementa `PostGuardado` con estado `paso`; "Revisar después" en Antes de firmar salta a Pago; "Saltar por ahora" en Pago termina en Guardado. Mantiene el `registro` para el resumen final.
- [ ] **Step 2:** En `Escanear.tsx`, el caso `guardado` renderiza `PostGuardado` en lugar de `PantallaGuardado`; la navegación del `Marco` queda en modo `"marca"` durante los pasos 1 a 3 y completa en el cierre.
- [ ] **Step 3:** En `PantallaGuardado`, muestra la hora de guardado con `fechaLocal(new Date(registro.creadoEn))` y la hora local, no UTC; pasa sus textos a `t`.
- [ ] **Step 4:** Verifica `tsc` y el recorrido completo en el navegador con una factura de ejemplo (entrada manual sirve) y con una boleta; con la hora del equipo después de las 21:00 el día mostrado es el local.
- [ ] **Step 5:** Commit `Recorrido tras guardar: resultado, antes de firmar y pago; fecha local en Guardado`.

---

### Task 9: Pestaña Pagos

**Files:**
- Create: `apps/web/src/features/app/components/pagos/Pagos.tsx`
- Modify: `apps/web/src/app/(app)/pagos/page.tsx` (usa `<Pagos />`), `es.ts`, `en.ts` (extiende `t.pagos`)

**Interfaces:**
- Produces: `Pagos()` sin props.
- Consumes: `usePagos()` (`pagos` con grupos `vencidas`, `proximas`, `posteriores`, `sinPlazo`, `pagadas` y `totalPorPagar`, `marcarPagada(id)`, `deshacer(id)`, `cargando`, `falloCargar`, `recargar`, `guardando`, `falloGuardar`); `diasHasta` y `t.vencimiento` (Tareas 2 y 3).

Boards: `Movil-Pagos*.dc.html` (normal, vacío, cargando, error), `Desktop-Pagos.dc.html`, `Movil-EN-Pagos.dc.html`.

- [ ] **Step 1:** Implementa la pantalla: "Por pagar" arriba (`totalPorPagar`; las sin plazo aparte y sin sumar); grupos en el orden Vencidas (en tono de alerta), Próximos 7 días, Más adelante, Sin plazo, Pagadas; cada fila con proveedor, folio, total, texto de vencimiento ("vence en 3 días" / "venció hace 2") y "Marcar pagada" o "Deshacer".
- [ ] **Step 2:** Casos de fila: `repetida` muestra `t.pagos.copia` y no suma; `sinTotal` lo indica; con `diferencias`, muestra el resumen y `t.pagos.notaCredito` junto al pago, y el monto sigue siendo el total.
- [ ] **Step 3:** Estados vacío (`t.pagos.vacio`), cargando, fallo de lectura con reintento, y fallo de guardado conservando la lista; el botón de la fila se deshabilita con `guardando`.
- [ ] **Step 4:** En escritorio, lista en columnas con el resumen fijo al lado, como en el tablero.
- [ ] **Step 5:** Verifica `tsc`; compara con los tableros a 390 y 1280 px; marcar pagada y deshacer mueven la fila de grupo y actualizan el total.
- [ ] **Step 6:** Commit `Pestaña Pagos con grupos por vencimiento, totales y nota de crédito`.

---

### Task 10: Inicio con avisos e Historial con marcas y Excel

**Files:**
- Modify: `apps/web/src/features/app/components/escanear/Inicio.tsx`, `historial/Historial.tsx`, `es.ts`, `en.ts`

**Interfaces:**
- Consumes: `useAvisos()` (Tarea 3), `estadoRecepcion` (Tarea 2), `useExportarExcel()` (`exportar(registros, nombre?)`, `generando`, `fallo`), `RUTA_PAGOS`, `RUTA_HISTORIAL`.

Boards: `Main.dc.html`, `Desktop-Inicio.dc.html`, `Movil-Historial.dc.html`, `Desktop-Historial.dc.html`.

- [ ] **Step 1:** En `Inicio`, dos tarjetas de aviso entre las acciones y los contadores: "N facturas por recibir" (enlaza al historial) y "N pagos vencidos o en 7 días" con "M vencidas · $X en total" (enlaza a `/pagos`). Si el aviso es cero, no se muestra; si `useAvisos` falla, no se muestra y no se rompe la pantalla.
- [ ] **Step 2:** En `Historial`, cada factura lleva la marca "Por recibir", "Con faltantes" o "Recibida" según `estadoRecepcion`, en la tabla de escritorio y en la lista del celular; las boletas no llevan marca.
- [ ] **Step 3:** En `Historial`, Excel como botón principal y CSV como secundario (decisión: el diseño dibuja solo CSV; la guía 11.7 pide Excel principal). Con `fallo`, muestra `t.excel.error`; con `generando`, `t.excel.generando`.
- [ ] **Step 4:** Verifica `tsc`; compara con los tableros; con datos de ejemplo, las marcas coinciden con el estado real de cada factura.
- [ ] **Step 5:** Commit `Avisos en Inicio, marcas de recepción en Historial y exportación a Excel`.

---

### Task 11: Detalle con recepción, pago, alzas y montos completos

**Files:**
- Modify: `apps/web/src/features/app/components/historial/Detalle.tsx`, `es.ts`, `en.ts`

**Interfaces:**
- Consumes: `AntesDeFirmar` y `PagoYPrecios` (Tareas 5 y 7) montados en el lugar con `onTerminar` que recarga el registro; `useResultadoGuardado(id).resultado.alertas`; `usePagos().marcarPagada` / `deshacer`; `estadoRecepcion`; `diasHasta`; `useExportarExcel`.

Boards: `Movil-Detalle.dc.html`, `Desktop-Detalle.dc.html`.

- [ ] **Step 1:** Agrega la sección "Recepción y pago" con dos tarjetas: Recepción (marca, resumen de diferencias con monto aproximado, "Pide la nota de crédito", acción "Contar") y Pago (estado Por pagar / Pagada, condición y vencimiento con días restantes, acciones "Cambiar plazo" y "Marcar pagada" / "Deshacer"). "Contar" y "Cambiar plazo" muestran `AntesDeFirmar` / `PagoYPrecios` en el mismo lugar y, al terminar, recargan el registro. Solo para facturas.
- [ ] **Step 2:** Agrega "Alzas de esta factura" con las alertas del documento (costo anterior → nuevo y porcentaje) y el enlace "Ver precios sugeridos" que abre `ResultadoGuardado`.
- [ ] **Step 3:** Corrige los fallos del 24-nov: muestra el flete y cada impuesto específico (IABA, ILA) en "Montos" con su base; el texto de cuadre menciona el impuesto específico cuando existe y no afirma "neto más IVA da el total" si hay impuestos adicionales (en `MontosLectura`).
- [ ] **Step 4:** Excel como acción principal del registro (`exportar([registro], nombre)`), CSV secundario, como en Historial.
- [ ] **Step 5:** Verifica `tsc`; compara con ambos tableros; una factura con flete e IABA muestra los dos; contar y cambiar plazo actualizan las tarjetas sin salir del detalle.
- [ ] **Step 6:** Commit `Detalle con recepción, pago, alzas, flete e impuesto específico`.

---

### Task 12: Textos de las pantallas existentes en ambos idiomas

**Files:**
- Modify: `escanear/Inicio.tsx`, `Leyendo.tsx`, `Revision.tsx`, `Cierres.tsx`, `FormularioDocumento.tsx`, `Campos.tsx`, `FotoDocumento.tsx`, `historial/Historial.tsx`, `historial/Detalle.tsx`, `Marco.tsx`, `lib/textos.ts`, `lib/filtros.ts`, `es.ts`, `en.ts`

**Interfaces:**
- Consumes: `useTextos()`; `mensajeDe(estado, idioma)` para errores de lectura (guía 11.8); `mensajeDe(hallazgo, idioma)` para validación.
- Produces: claves nuevas por pantalla en `t` (`inicio`, `leyendo`, `revision`, `cierres`, `historial`, `detalle`, `campos`, `consentimiento`, `tipos`, `categorias`).

- [ ] **Step 1:** Mueve a `es.ts` todas las cadenas fijas de esas pantallas (títulos, botones, ayudas, etiquetas de campos, textos de consentimiento, tipos, categorías y filtros) y agrega su traducción a `en.ts`.
- [ ] **Step 2:** Sustituye los textos fijos por `t.*`; en la fase `error` usa `mensajeDe(estado, idioma)` en lugar de `estado.mensaje`. Los avisos de la IA local y los errores de almacenamiento siguen solo en español (documentado en la guía 11.8).
- [ ] **Step 3:** Verifica `tsc` (no debe faltar ninguna clave en `en.ts`) y `npm test -w apps/web`; recorre Escanear, Historial y Detalle en inglés y en español: no queda ninguna cadena en el idioma equivocado salvo las dos excepciones.
- [ ] **Step 4:** Commit `Pantallas existentes en español e inglés`.

---

### Task 13: Revisión sin desborde en escritorio

**Files:**
- Modify: `escanear/Revision.tsx`, `FormularioDocumento.tsx`, `FotoDocumento.tsx`

Boards: `Desktop-Revision.dc.html`, `Movil-Revision.dc.html`.

- [ ] **Step 1:** Reproduce el desborde a 1280 px (la revisión se ensancha más que la ventana) y reorganiza la disposición de escritorio según el tablero hasta que no haya scroll horizontal (cuadrículas con `minmax(0, 1fr)` y `min-w-0` en columnas con tablas o campos largos).
- [ ] **Step 2:** Verifica a 1280, 1024 y 390 px: sin scroll horizontal y con la foto y el formulario visibles como en el tablero.
- [ ] **Step 3:** Commit `La revisión cabe en escritorio sin desbordar`.

---

### Task 14: Verificación final

- [ ] **Step 1:** `npm test` en la raíz: todas las suites en verde.
- [ ] **Step 2:** `npx tsc --noEmit -p apps/web/tsconfig.json` y `npm run build -w apps/web`: sin errores y con salida en `apps/web/out`.
- [ ] **Step 3:** Recorrido manual en 390 y 1280 px, en español e inglés: foto → revisión → guardar → resultado → antes de firmar (con y sin diferencias) → mensaje → pago → Pagos → marcar pagada y deshacer → Detalle → Historial → Inicio con avisos. Anota cualquier diferencia con el diseño.
- [ ] **Step 4:** Actualiza la sección 10.4 de `docs/superpowers/specs/2026-11-23-facturin-api-para-pantallas.md` y `docs/superpowers/notes/pendientes-tras-proyecto-base.md` con lo que quedó hecho y lo pendiente.
- [ ] **Step 5:** Commit `Guía y pendientes al día tras las pantallas`.

---

## Self-Review

- **Cobertura:** resultado (T4), antes de firmar y falta algo (T5), mensaje (T6), pago (T7), Pagos (T9), ajustes a Inicio, Historial y Detalle (T10, T11), idioma (T1, T12), fallos conocidos del 24-nov: desborde (T13), flete e impuesto y texto de cuadre (T11), fecha UTC (T8). Cableado de `cargarConfigRemota` (T1). Excel (T10, T11).
- **Tipos:** `Avisos`, `EstadoRecepcion`, `parsearCantidad`, `diasHasta` se definen en T2 y se usan con esos nombres en T3, T5, T9, T10 y T11; `paso` y `onTerminar` tienen la misma forma en T4, T5 y T7.
- **Decisiones mías, no del diseño:** Excel como botón principal (T10, T11); detección de "primera factura" mediante un dato añadido a `cargarResultadoGuardado` (T4); recorrido en 3 pasos según "Paso 3 de 3" de `Movil-Pago`.
- **Sin pruebas automáticas de componentes:** el proyecto no tiene testing-library y agregarla excede el alcance; la lógica nueva va con pruebas (T2) y cada pantalla con verificación manual contra su tablero. Si se quiere cobertura de componentes, es un plan aparte.
- **Riesgo:** el diseño sigue editándose; si un tablero cambia entre tareas, manda el tablero.
- **Modelos:** cada lote tiene asignado modelo, esfuerzo y revisión en "Modelos y esfuerzo por tarea"; ningún paso usa Opus.

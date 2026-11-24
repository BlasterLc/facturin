# Facturín — inteligencia de costos, inglés y Remote Config: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agregar al núcleo y a la app alertas de alza de costo con margen y precio sugerido, aviso de factura repetida, mensajes en inglés/español y Remote Config, sin tocar las pantallas (las hace Augusto).

**Architecture:** Funciones puras en `packages/core/src/costos/` sobre `RegistroDocumento[]`; un libro de precios en IndexedDB (nuevo almacén en la misma base); catálogo de mensajes por código en el núcleo; Remote Config en `apps/web/src/lib`. La IA no interviene en ningún número.

**Tech Stack:** TypeScript, Jest/ts-jest, Next 16 estática, Firebase (`firebase/remote-config`), `fake-indexeddb` en los tests de la app.

**Spec:** `docs/superpowers/specs/2026-11-24-facturin-inteligencia-de-costos-design.md` (el borrador aprobado el 24-nov; las cuatro reglas de cálculo de su sección 4.2 están confirmadas). Este plan refina su 4.1: `analizarCostos` recibe el documento nuevo además del historial.

## Global Constraints

- Entorno: `source ~/.nvm/nvm.sh && nvm use 22` antes de cualquier `npm`. Tests: `npm test -w packages/core -- <patrón>` y `npm test -w apps/web -- <patrón>`.
- Commits en español, descriptivos, **sin atribución a Claude**. Pedir consentimiento antes de crear ramas, hacer push o publicar.
- `packages/core` (salvo `src/firebase/`) no importa DOM, IndexedDB ni Firebase.
- Moneda: pesos chilenos enteros. IVA 19 % (factor 1,19). El precio de venta se ingresa **con IVA**.
- Costo unitario = `(netoLinea + impuestoEspecifico) / cantidad` si hay `cantidad > 0` y `netoLinea`; si no, `precioUnitario`; si tampoco, el producto no se compara.
- Margen = `1 − costo / (precioVentaConIva / 1,19)`, en porcentaje con 1 decimal. Precio sugerido = `costoNuevo / (1 − margenObjetivoPct/100) × 1,19`, redondeado **hacia arriba** al múltiplo de $10.
- Valores por defecto: `umbralAlzaPct = 3`, `margenObjetivoPct = 25`, `modeloNube = "gemini-3.5-flash-lite"`.
- Alza: variación ≥ `umbralAlzaPct` y diferencia > $0. El producto previo viene del **registro más reciente con fecha estrictamente menor, mismo `rutEmisor` y `validacion.ok === true`** que contenga la misma clave de producto.
- Textos al usuario: inglés por defecto, español disponible. Nada de voseo en español.
- Los mensajes dicen "en tu dispositivo cuando es posible, nube solo con permiso"; nunca "tus datos no salen del dispositivo".

## Review Focus

1. Cantidad 0 o `null`, costo anterior 0 o líneas con neto negativo (notas de crédito): no hay alerta ni `NaN`/`Infinity` (Tareas 1 y 3).
2. `rutEmisor` nulo: no se compara historial ni se declara repetida por emisor y folio (Tareas 3 y 4).
3. Documento ya guardado en el historial al analizarlo: no se compara consigo mismo (Tareas 3 y 4).
4. Migración de IndexedDB v1 → v2: los documentos existentes siguen ahí (Tarea 6).
5. Remote Config sin conexión o con valores basura (`"abc"`, negativos, 0): se usan los valores por defecto (Tarea 7).

---

## File Structure

Crear en el núcleo: `src/costos/producto.ts`, `margen.ts`, `analizar.ts`, `repetida.ts`, `repositorioPrecios.ts`; `src/mensajes/{catalogo,en,es,index}.ts`. Crear en la app: `src/data/abrirBase.ts`, `src/data/repositorioPrecios.ts`, `src/lib/configRemota.ts`, `src/lib/idioma.ts`. Modificar: `tipos.ts` (`Hallazgo.datos`), `validar.ts`, `index.ts`, `firebase/proveedorFirebase.ts`, `data/repositorioIndexedDB.ts`, `lib/controlador.ts`, la guía de pantallas. Tests en `packages/core/test/costos/*.test.ts`, `test/mensajes.test.ts`, `apps/web/test/*.test.ts`.

---

### Task 1: Clave de producto y costo unitario

**Files:** Create `packages/core/src/costos/producto.ts`; Test `packages/core/test/costos/producto.test.ts`.

**Interfaces:**
- Produces: `normalizarDescripcion(texto: string): string`; `claveProducto(rutEmisor: string | null, item: ItemDocumento): string | null`; `costoUnitario(item: ItemDocumento): number | null`.

- [ ] **Step 1: Write the failing tests**
  - `normalizarDescripcion("  ACEITE Maravilla 900 ml. ")` → `"aceite maravilla 900 ml"`; `"Leche Entera 1 L"` y `"LECHE ENTERA 1 L."` dan el mismo resultado; `"Café Molido"` → `"cafe molido"`.
  - `claveProducto("76.123.456-7", {codigo:"A-12", descripcion:"x", ...})` → `"76.123.456-7|c:a-12"`; sin código (o `""`) → `"76.123.456-7|d:<descripcion normalizada>"`; `rutEmisor` nulo → `null`; sin código y descripción vacía → `null`.
  - `costoUnitario`: `{cantidad:6, netoLinea:5880, impuestoEspecifico:null}` → `980`; con `impuestoEspecifico:1080` → `1160`; `cantidad:null, precioUnitario:980` → `980`; `cantidad:0` → `null`; `netoLinea` negativo → `null`; sin ninguno → `null`.
- [ ] **Step 2: Run** `npm test -w packages/core -- costos/producto` → FAIL (módulo no existe).
- [ ] **Step 3: Implement** las tres funciones con las firmas de arriba. Normalizar con `NFD` sin diacríticos, minúsculas, todo lo que no sea letra o dígito a espacio, espacios colapsados. `costoUnitario` redondea a entero (`Math.round`) y devuelve `null` si el resultado no es finito o es ≤ 0.
- [ ] **Step 4: Run** el mismo comando → PASS.
- [ ] **Step 5: Commit** `git add packages/core/src/costos/producto.ts packages/core/test/costos/producto.test.ts && git commit -m "Clave de producto y costo unitario por línea"`.

### Task 2: Margen y precio sugerido

**Files:** Create `packages/core/src/costos/margen.ts`; Test `packages/core/test/costos/margen.test.ts`.

**Interfaces:**
- Produces: `margenPct(costo: number, precioVentaConIva: number): number | null`; `sugerirPrecioVenta(costo: number, margenObjetivoPct: number): number | null`.

- [ ] **Step 1: Failing tests:** `margenPct(980, 1490)` → `21.7`; `margenPct(1060, 1490)` → `15.3`; `margenPct(980, 0)` → `null`; costo ≤ 0 → `null`. `sugerirPrecioVenta(1060, 25)` → `1690`; `sugerirPrecioVenta(1060, 100)` → `null`; `sugerirPrecioVenta(1060, 0)` → `1270` (1060 × 1,19 = 1261,4, sube al múltiplo de 10); margen fuera de `[0, 95]` → `null`.
- [ ] **Step 2: Run** `npm test -w packages/core -- costos/margen` → FAIL.
- [ ] **Step 3: Implement** ambas con las reglas de Global Constraints.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `"Cálculo de margen y precio de venta sugerido"`.

### Task 3: `analizarCostos`

**Files:** Create `packages/core/src/costos/analizar.ts`; Modify `packages/core/src/index.ts`; Test `packages/core/test/costos/analizar.test.ts`.

**Interfaces:**
- Consumes: Tareas 1 y 2; `RegistroDocumento`, `DocumentoExtraido` de `tipos.ts`.
- Produces:
  ```ts
  export interface ConfigCostos { umbralAlzaPct: number; margenObjetivoPct: number }
  export const CONFIG_COSTOS_POR_DEFECTO: ConfigCostos; // { 3, 25 }
  export interface AlertaAlza {
    tipo: "alza"; clave: string; descripcion: string;
    costoAnterior: number; costoNuevo: number; diferencia: number; variacionPct: number;
    documentoAnteriorId: string;
    margen: null | { precioVenta: number; margenAntes: number; margenAhora: number; precioSugerido: number | null };
  }
  export function analizarCostos(
    documento: DocumentoExtraido, historial: RegistroDocumento[],
    preciosVenta: Readonly<Record<string, number>>, config?: ConfigCostos,
  ): AlertaAlza[];
  ```
  `index.ts` exporta todo lo anterior. `margen` es `null` si no hay precio de venta para la clave; `precioSugerido` es `null` si `margenAhora >= margenObjetivoPct`.

- [ ] **Step 1: Failing tests** (fixture: dos facturas del mismo `rutEmisor`, producto con código "A-12"):
  - 980 → 1060: una alerta con `diferencia 80`, `variacionPct 8.2`, `margen: null`.
  - Con `preciosVenta = { [clave]: 1490 }`: `margenAntes 21.7`, `margenAhora 15.3`, `precioSugerido 1690`.
  - 980 → 1000 (2 %) con umbral 3: sin alerta. Costo igual o menor: sin alerta.
  - El historial incluye al propio documento (misma fecha): se ignora. Fecha posterior: se ignora.
  - Registro previo con `validacion.ok === false`: se ignora y se usa el anterior válido.
  - `documento.rutEmisor === null` o `fecha === null`: `[]`.
  - Cantidad 0, costo anterior que no se puede calcular, línea con neto negativo: sin alerta y sin `NaN`.
  - Varias alertas salen ordenadas por `variacionPct` descendente.
- [ ] **Step 2: Run** `npm test -w packages/core -- costos/analizar` → FAIL.
- [ ] **Step 3: Implement.** Para cada línea con clave y costo calculables, buscar el registro previo según la regla de Global Constraints (más reciente por `fecha`; empate por `creadoEn`), calcular variación `(nuevo − anterior) / anterior × 100` con 1 decimal. Si `config` es `undefined`, usar los valores por defecto.
- [ ] **Step 4: Run** → PASS, y `npm test -w packages/core` completo en verde.
- [ ] **Step 5: Commit** `"Alertas de alza de costo con margen y precio sugerido"`.

### Task 4: `detectarRepetida`

**Files:** Create `packages/core/src/costos/repetida.ts`; Modify `index.ts`; Test `packages/core/test/costos/repetida.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  export interface Repetida {
    regla: "mismo-folio" | "mismo-total-y-fecha";
    registroId: string; folio: string | null; fecha: string | null;
  }
  export function detectarRepetida(
    documento: DocumentoExtraido, historial: RegistroDocumento[], opciones?: { excluirId?: string },
  ): Repetida | null;
  ```

- [ ] **Step 1: Failing tests:** mismo `rutEmisor` y `folio` → `"mismo-folio"`; mismo emisor, total y fecha con otro folio → `"mismo-total-y-fecha"`; distinto emisor → `null`; `rutEmisor` nulo → `null`; folio nulo o solo ceros no cuenta para la regla del folio; total 0 o fecha nula no cuentan para la segunda regla; `excluirId` ignora ese registro; si hay varias coincidencias gana la de regla `"mismo-folio"` y, dentro de una regla, la más reciente.
- [ ] **Step 2: Run** `npm test -w packages/core -- costos/repetida` → FAIL.
- [ ] **Step 3: Implement** con las reglas del spec §4.2.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `"Aviso de factura repetida"`.

### Task 5: Catálogo de mensajes en inglés y español

**Files:** Create `packages/core/src/mensajes/{catalogo,en,es,index}.ts`; Modify `tipos.ts`, `validar.ts`, `index.ts`; Test `packages/core/test/mensajes.test.ts`, ajustar `validar.test.ts` solo si cambia algún `mensaje`.

**Interfaces:**
- Produces: `type Idioma = "en" | "es"`; `Hallazgo.datos?: Record<string, string | number>` (nuevo campo opcional; `mensaje` se mantiene en español para no romper a las pantallas actuales); `mensajeDe(hallazgo: { codigo: string; datos?: Record<string, string | number> }, idioma: Idioma): string`.
- Claves del catálogo: todos los códigos de `validar.ts` (`TIPO_INCOHERENTE`, `FOLIO_SOSPECHOSO`, `CAMPO_OBLIGATORIO`, `FECHA_INVALIDA`, `RUT_INVALIDO`, `MONTO_NO_ENTERO`, `SIN_ITEMS`, `SUMA_ITEMS`, `LINEA_NO_CUADRA`, `NETO_LINEA_NO_CUADRA`, `IMPUESTO_ESPECIFICO_NO_CUADRA`, `IVA_NO_CUADRA`, `TOTAL_NO_CUADRA`, `IVA_EN_CERO`), más `SUGERENCIA_NETO`, `ALZA_COSTO` y `FACTURA_REPETIDA`. Marcadores `{nombre}` interpolados desde `datos`.

- [ ] **Step 1: Failing tests:** (a) `Object.keys(en)` igual a `Object.keys(es)`; (b) `mensajeDe({codigo:"IVA_NO_CUADRA", datos:{obtenido:4186, esperado:4857}}, "en")` contiene `"4186"` y `"4857"` y no contiene `"{"`; (c) idéntico en `"es"`; (d) un código desconocido devuelve el propio código (no lanza); (e) para cada hallazgo que producen las fixtures de `validar.test.ts` con errores, `mensajeDe(h, "en")` no contiene `"{"` (los `datos` llenaron todos los marcadores).
- [ ] **Step 2: Run** `npm test -w packages/core -- mensajes` → FAIL.
- [ ] **Step 3: Implement.** Agregar `datos` a cada `err(...)`/`adv(...)` de `validar.ts` que interpola valores (campo, número de línea, esperado, obtenido, suma, objetivo). `FECHA_INVALIDA` se unifica en un solo texto en el catálogo ("The date is not valid." / "La fecha no es válida."); el detalle "fuera de rango" sigue en `mensaje`. Los textos en inglés los redacta quien implementa, claros para un jurado que lee contabilidad básica.
- [ ] **Step 4: Run** `npm test -w packages/core` completo → PASS (los 169 previos siguen en verde).
- [ ] **Step 5: Commit** `"Catálogo de mensajes en inglés y español y datos estructurados en los hallazgos"`.

### Task 6: Libro de precios local

**Files:** Create `packages/core/src/costos/repositorioPrecios.ts`, `apps/web/src/data/abrirBase.ts`, `apps/web/src/data/repositorioPrecios.ts`; Modify `apps/web/src/data/repositorioIndexedDB.ts`, `apps/web/src/lib/controlador.ts`, `packages/core/src/index.ts`; Test `apps/web/test/repositorioPrecios.test.ts`, `apps/web/test/migracionBase.test.ts`.

**Interfaces:**
- Produces (núcleo):
  ```ts
  export interface PrecioVenta { clave: string; precioVenta: number; actualizadoEn: string }
  export interface RepositorioPrecios {
    obtenerPrecio(clave: string): Promise<PrecioVenta | null>;
    guardarPrecio(clave: string, precioVenta: number): Promise<PrecioVenta>;
    listarPrecios(): Promise<PrecioVenta[]>;
    obtenerMargenObjetivo(): Promise<number | null>;
    fijarMargenObjetivo(pct: number): Promise<void>;
  }
  ```
  `guardarPrecio` rechaza (lanza `Error`) si `precioVenta` no es un entero > 0; `fijarMargenObjetivo` si `pct` no está en `[0, 95]`.
- Produces (app): `crearRepositorioPrecios(nombreBd = "facturin"): RepositorioPrecios`; `abrirBase.ts` exporta `abrir(nombreBd)`, `pedir`, `envolver` (movidos desde `repositorioIndexedDB.ts`); `obtenerControlador()` devuelve además `precios: RepositorioPrecios`.

- [ ] **Step 1: Failing tests** (con `import "fake-indexeddb/auto"`, nombre de base único por test como el test existente): guardar y obtener un precio; `guardarPrecio` dos veces la misma clave actualiza `actualizadoEn` y deja un solo registro; precio `0`, `-5`, `10.5` rechazados; `obtenerMargenObjetivo()` es `null` al inicio y devuelve `30` tras `fijarMargenObjetivo(30)`; `fijarMargenObjetivo(96)` rechaza. **Migración:** abrir a mano una base en versión 1 con el almacén `documentos` y un registro, luego crear ambos repositorios (versión 2) y comprobar que `listar()` devuelve ese registro y `listarPrecios()` devuelve `[]`.
- [ ] **Step 2: Run** `npm test -w apps/web -- repositorioPrecios migracionBase` → FAIL.
- [ ] **Step 3: Implement.** `abrir` pasa a abrir la versión 2 y, en `onupgradeneeded`, crea cada almacén solo si falta: `documentos` (con sus índices `creadoEn` y `orden`), `precios` (`keyPath: "clave"`) y `ajustes` (`keyPath: "nombre"`, guarda `{nombre:"margenObjetivo", valor}`). `repositorioIndexedDB.ts` importa desde `abrirBase.ts` sin cambiar su comportamiento. En `controlador.ts` crear `crearRepositorioPrecios()` y devolverlo.
- [ ] **Step 4: Run** `npm test -w apps/web` completo → PASS (incluye los tests previos del repositorio de documentos).
- [ ] **Step 5: Commit** `"Libro de precios local y migración de la base a la versión 2"`.

### Task 7: Remote Config y modelo de la nube

**Files:** Create `apps/web/src/lib/configRemota.ts`; Modify `packages/core/src/firebase/proveedorFirebase.ts`, `apps/web/src/lib/controlador.ts`; Test `apps/web/test/configRemota.test.ts`, `packages/core/test/proveedorFirebase.test.ts`.

**Interfaces:**
- Produces:
  ```ts
  export interface ConfiguracionRemota extends ConfigCostos { modeloNube: string }
  export const CONFIG_REMOTA_POR_DEFECTO: ConfiguracionRemota; // { 3, 25, MODELO_NUBE }
  export function interpretarConfigRemota(valores: { umbral_alza_pct?: unknown; margen_objetivo_pct?: unknown; modelo_nube?: unknown }): ConfiguracionRemota;
  export function configRemotaActual(): ConfiguracionRemota;           // síncrona: último valor cargado o el de por defecto
  export function cargarConfigRemota(): Promise<ConfiguracionRemota>;  // nunca rechaza
  ```
  `crearProveedorFirebase(ai, config: { modeloNube?: string | (() => string) })` resuelve el modelo en cada `extraer`, para que un cambio de Remote Config aplique sin recrear el controlador.

- [ ] **Step 1: Failing tests:** `interpretarConfigRemota({})` → valores por defecto; `{umbral_alza_pct:"5", margen_objetivo_pct:"30", modelo_nube:"gemini-x"}` → `{5, 30, "gemini-x"}`; `"abc"`, `-1`, `0` para el umbral, `100` para el margen, y `modelo_nube: ""` caen a los valores por defecto (umbral válido: `(0, 100]`; margen válido: `[1, 90]`). En el proveedor: pasar `modeloNube` como función y comprobar que la llamada a la nube usa el valor devuelto en cada `extraer` (mismo estilo de mock que el test existente).
- [ ] **Step 2: Run** `npm test -w apps/web -- configRemota` y `npm test -w packages/core -- proveedorFirebase` → FAIL.
- [ ] **Step 3: Implement.** `cargarConfigRemota` usa `getRemoteConfig(inicializarFirebase().app)` con `defaultConfig` igual a los valores por defecto, `minimumFetchIntervalMillis` de 5 minutos en producción y 0 en desarrollo, `fetchAndActivate`, y un tope de 3 s; cualquier error devuelve los valores por defecto y los deja en `configRemotaActual()`. `controlador.ts` pasa `modeloNube: () => configRemotaActual().modeloNube`.
- [ ] **Step 4: Run** `npm test` completo (núcleo y app) → PASS.
- [ ] **Step 5: Manual (usuario):** crear en la consola de Firebase → Remote Config los parámetros `umbral_alza_pct` (3), `margen_objetivo_pct` (25) y `modelo_nube` (`gemini-3.5-flash-lite`) y publicarlos. Verificar en Chrome que `cargarConfigRemota()` devuelve esos valores (consola del navegador en `/prueba`).
- [ ] **Step 6: Commit** `"Remote Config para el umbral de alza, el margen objetivo y el modelo de la nube"`.

### Task 8: Idioma de la interfaz

**Files:** Create `apps/web/src/lib/idioma.ts`; Test `apps/web/test/idioma.test.ts`.

**Interfaces:**
- Produces: `obtenerIdioma(): Idioma` (por defecto `"en"`); `fijarIdioma(idioma: Idioma): void`; la preferencia se guarda en `localStorage["facturin.idioma"]`, con `try/catch` en cada acceso. Un valor desconocido o ausente devuelve `"en"`. Importa `Idioma` de `@facturin/core`.

- [ ] **Step 1: Failing tests** (entorno `jsdom` si el jest de la app ya lo usa; si no, simular `localStorage` con un objeto): sin valor → `"en"`; `fijarIdioma("es")` → `obtenerIdioma()` es `"es"`; valor `"fr"` guardado → `"en"`; `localStorage` que lanza → `"en"` sin lanzar.
- [ ] **Step 2: Run** `npm test -w apps/web -- idioma` → FAIL.
- [ ] **Step 3: Implement** ambas funciones.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `"Preferencia de idioma de la interfaz, inglés por defecto"`.

### Task 9: Guía para las pantallas y verificación final

**Files:** Modify `docs/superpowers/specs/2026-11-23-facturin-api-para-pantallas.md`, `docs/superpowers/notes/pendientes-tras-proyecto-base.md`.

- [ ] **Step 1:** Agregar a la guía una sección "Análisis de costos" con: firmas de `analizarCostos`, `detectarRepetida`, `claveProducto`, `RepositorioPrecios`, `mensajeDe`, `obtenerIdioma`/`fijarIdioma`, `cargarConfigRemota`/`configRemotaActual`; el flujo recomendado (tras guardar el registro: `obtenerControlador().repositorio.listar()` → `listar precios` → `analizarCostos` y `detectarRepetida` con `excluirId`); el boceto de la tarjeta de alza de la sección 4 de la idea (con datos inventados rotulados como tales); y la regla "los textos del usuario salen de `mensajeDe`, no de `Hallazgo.mensaje`".
- [ ] **Step 2:** Actualizar la nota de pendientes: lo hecho aquí sale de la lista; quedan los puntos ajenos de la sección 7 del diseño.
- [ ] **Step 3: Verify** `npm test` (núcleo y app) en verde y `npm run build -w apps/web` sin errores; anotar los conteos reales de tests en el mensaje final.
- [ ] **Step 4: Commit** `"Guía de pantallas con el análisis de costos y pendientes al día"`. Avisar a Augusto del cambio en la guía (el push lo decide el usuario).

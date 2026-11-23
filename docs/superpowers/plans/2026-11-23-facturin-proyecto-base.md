# Facturín — proyecto base Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar el repo con un monorepo funcional: el núcleo (`packages/core`) con normalización, validación, orquestación híbrida, exportador CSV y controlador del flujo de lectura, todo probado con Jest; el adaptador de Firebase AI Logic; el repositorio de historial en IndexedDB; y una app Next.js estática que inicializa Firebase con App Check y muestra el estado de Gemini Nano con el botón "Activar IA local". Con esto, las pantallas (a cargo de Augusto) solo consumen funciones ya probadas.

**Architecture:** npm workspaces con `packages/core` (TypeScript puro, consumido como fuente) y `apps/web` (Next.js con exportación estática). El dominio del núcleo no depende de React, Next ni Firebase; el adaptador de Firebase vive en un punto de entrada aparte (`@facturin/core/firebase`). La lógica ya está probada en `spikes/nano-check/logic.js`; este plan la porta a TypeScript con tests.

**Tech Stack:** Node 22 LTS, TypeScript 5.x, Jest 30 + ts-jest 29, Next.js 16 (`output: "export"`), React 19, Firebase JS SDK ^13.4.0 (`firebase/ai`, `firebase/app-check`).

**Spec:** [`docs/superpowers/specs/2026-11-22-facturin-design.md`](../specs/2026-11-22-facturin-design.md), [`2026-11-22-facturin-core-contract.md`](../specs/2026-11-22-facturin-core-contract.md) y [`2026-11-22-facturin-funcionamiento-general.md`](../specs/2026-11-22-facturin-funcionamiento-general.md). La implementación de referencia de las reglas es `spikes/nano-check/logic.js`.

## Global Constraints

- Firebase JS SDK **12.5.0 o superior**; Chrome de escritorio **139+** para on-device.
- Licencia **Apache 2.0**; repo privado hasta el final, luego público.
- Montos en **pesos chilenos enteros**; fechas en **ISO `YYYY-MM-DD`**; nombres de campos en camelCase y en español, como en el contrato.
- El núcleo **nunca** llama a la nube sin que `pedirConsentimientoNube` devuelva `true`. Un callback que falla o rechaza cuenta como "no".
- El adaptador usa `ONLY_ON_DEVICE` para el intento local y `ONLY_IN_CLOUD` solo tras el consentimiento. No se usa `PREFER_ON_DEVICE`, porque cae a la nube sin preguntar.
- `packages/core/src` (salvo `firebase/`) no importa React, Next, Firebase ni el DOM.
- Nada de otros productos en el repo: ni código, ni lógica, ni modelo de datos.
- Tests con **Jest**. Commits en español, descriptivos, **sin atribución a Claude**.
- Sin comentarios en HTML/CSS.
- Los valores reales de Firebase van en `.env.local` (ignorado por Git); `.env.example` solo lleva los nombres.
- Los fixtures de tests no llevan datos reales de facturas: RUT de ejemplo con dígito verificador válido (`12.345.678-5`) y nombres genéricos.

## Review Focus

1. **Montos que no llegan como enteros** (el modelo devuelve `3.965` como decimal o `"3.965"` como texto): se normalizan los textos y los decimales se marcan, nunca se corrigen a ciegas. Tests en Tareas 1 y 3.
2. **Salida del modelo malformada** (`items` que no es arreglo, campos ausentes, `null`): `normalizarDocumento` no lanza. Test en Tarea 2.
3. **El callback de consentimiento lanza o rechaza**, o el usuario cancela con el diálogo abierto: se trata como un "no" y nunca se envía a la nube. Tests en Tareas 6 y 11.
4. **Texto leído que empieza con `=`, `+`, `-` o `@`** (una descripción como `=HYPERLINK(...)`): al exportar a CSV no debe ejecutarse como fórmula en Excel. Test en Tarea 9.
5. **IndexedDB no disponible o sin espacio** (ventana privada, cuota llena, acceso bloqueado): guardar rechaza con un error propio (`ErrorAlmacenamiento`) y el usuario no pierde lo que estaba revisando. Tests en Tareas 10 y 11.

Cubiertos además en las tareas, aunque no figuren aquí: fechas raras (`29.07.2024`, `31/02/2024`, fechas futuras) en Tareas 1 y 3, y lectura local que lanza una excepción en Tarea 6.

---

## Estructura de archivos

```
package.json                         raíz: workspaces y scripts
.nvmrc                               "22"
tsconfig.base.json                   opciones TypeScript compartidas
packages/core/
  package.json  tsconfig.json  jest.config.js
  src/index.ts                       exporta el dominio y la orquestación
  src/tipos.ts                       tipos del contrato
  src/normalizar.ts                  aEntero, normalizarFecha, normalizarRut, rutValido
  src/normalizarDocumento.ts         crudo -> DocumentoExtraido
  src/validar.ts                     validarDocumento (+ sugerencia de neto)
  src/tabla.ts                       tablaAItems (lectura por encabezados)
  src/leerDocumento.ts               orquestación híbrida con consentimiento
  src/csv.ts                         exportarCsv
  src/repositorio.ts                 interfaz RepositorioDocumentos y ErrorAlmacenamiento
  src/flujo.ts                       controlador del flujo de lectura (máquina de estados)
  src/firebase/index.ts              punto de entrada @facturin/core/firebase
  src/firebase/esquema.ts            schema de salida estructurada
  src/firebase/proveedorFirebase.ts  ProveedorIA con firebase/ai
  test/*.test.ts  test/fixtures/*.ts
apps/web/
  package.json  next.config.ts  tsconfig.json  jest.config.js
  src/app/layout.tsx  src/app/page.tsx
  src/lib/firebase.ts                inicialización + App Check
  src/lib/estadoIALocal.ts           availability -> estado de pantalla
  src/data/repositorioIndexedDB.ts   implementación del historial en IndexedDB
  test/estadoIALocal.test.ts
```

---

### Task 1: Monorepo, Node 22 y normalizadores

**Files:**
- Create: `.nvmrc`, `package.json`, `tsconfig.base.json`, `packages/core/package.json`, `packages/core/tsconfig.json`, `packages/core/jest.config.js`, `packages/core/src/normalizar.ts`
- Test: `packages/core/test/normalizar.test.ts`

**Interfaces:**
- Produces (en `normalizar.ts`):
  - `aEntero(valor: unknown): number | null`
  - `normalizarFecha(valor: unknown): string | null`
  - `normalizarRut(valor: unknown): string | null`
  - `rutValido(rut: string | null): boolean`

- [ ] **Step 1: Instalar Node 22 y fijarlo.** `source ~/.nvm/nvm.sh && nvm install 22 && nvm use 22`; escribir `22` en `.nvmrc`. Cada comando posterior que use Node debe empezar con `source ~/.nvm/nvm.sh && nvm use 22`. Verificar con `node -v` (debe empezar por `v22`).

- [ ] **Step 2: Scaffold del workspace.** `package.json` raíz con `"private": true`, `"workspaces": ["packages/*", "apps/*"]` y el script `"test": "npm test --workspaces --if-present"`. `packages/core/package.json` con nombre `@facturin/core`, `"main": "src/index.ts"`, `exports` con `"."` y `"./firebase"` apuntando a `src/index.ts` y `src/firebase/index.ts`, y devDependencies `jest@^30`, `ts-jest@^29.4`, `typescript@^5`, `@types/jest@^30`. Decisión mía: TypeScript 5.x y no la 7, porque ts-jest 29 no garantiza soporte para la 7. `jest.config.js` con `preset: "ts-jest"` y `testEnvironment: "node"`. Ejecutar `npm install`.

- [ ] **Step 3: Escribir el test que falla** en `normalizar.test.ts`, con estas aserciones:
  - `aEntero("$ 3.965") === 3965`, `aEntero("33.945") === 33945`, `aEntero(3.965) === 3.965` (un decimal no se corrige), `aEntero("") === null`, `aEntero(null) === null`.
  - `normalizarFecha("29-07-2024") === "2024-07-29"`, `"29.07.2024"` y `"29/07/2024"` igual, `"2024-07-29"` igual, `"31/02/2024" === null`, `"abc" === null`.
  - `normalizarRut("R.U.T.: 12.345.678-5") === "12345678-5"` y `normalizarRut("R.U.T.: 77.272.423-F") === "77.272.423-F"` (un RUT mal leído se conserva para marcarlo como inválido), `normalizarRut(null) === null`.
  - `rutValido("12345678-5") === true`, `rutValido("12345678-9") === false`, `rutValido("77.272.423-F") === false`, `rutValido(null) === false`.

- [ ] **Step 4: Ejecutar y ver el fallo.** `npm test -w @facturin/core`. Esperado: FAIL, módulo `normalizar` inexistente.

- [ ] **Step 5: Implementar `normalizar.ts`.** Portar `aEntero`, `normalizarFecha`, `normalizarRut`, `dvRut` y `rutValido` de `spikes/nano-check/logic.js`, con tipos. El dígito verificador usa módulo 11 con factores 2 a 7 desde la derecha.

- [ ] **Step 6: Ejecutar y ver que pasa.** `npm test -w @facturin/core`. Esperado: PASS.

- [ ] **Step 7: Commit.** `git add .nvmrc package.json package-lock.json tsconfig.base.json packages/core && git commit -m "Monorepo con Node 22 y normalizadores de montos, fechas y RUT"`.

---

### Task 2: Tipos del contrato y normalizarDocumento

**Files:**
- Create: `packages/core/src/tipos.ts`, `packages/core/src/normalizarDocumento.ts`, `packages/core/src/index.ts`
- Test: `packages/core/test/normalizarDocumento.test.ts`

**Interfaces:**
- Consumes: `aEntero`, `normalizarFecha`, `normalizarRut` de `normalizar.ts`.
- Produces:
  - En `tipos.ts`: `TipoDocumento`, `Categoria`, `ItemDocumento`, `ImpuestoAdicional`, `DocumentoExtraido`, `Hallazgo`, `Sugerencia`, `Validacion`, `Procedencia`, `MotivoEscalamiento`, `ResultadoLectura`, `ProveedorIA`, `OpcionesLectura`, exactamente como en la sección 2 y 4 del contrato (con `Validacion.sugerencias: Sugerencia[]`, donde `Sugerencia = { campo: "neto"; actual: number | null; sugerido: number; mensaje: string }`, y `MotivoEscalamiento` con la variante adicional `{ tipo: "lectura-fallida" }`).
  - `normalizarDocumento(crudo: unknown): DocumentoExtraido`

- [ ] **Step 1: Escribir los tests que fallan**, con estas aserciones:
  - Un crudo con `items: "no es un arreglo"` devuelve `items` igual a `[]` (Review Focus 2).
  - `normalizarDocumento(null)` y `normalizarDocumento(undefined)` no lanzan y devuelven `tipoDocumento: "otro"`, `total: null`.
  - Un ítem con `precioUnitario: "3.965"` normaliza a `3965`.
  - Las cadenas vacías pasan a `null` (`folio: ""` → `null`).
  - `impuestosAdicionales` con un monto `0` o `null` se descarta; uno con monto `1084` se conserva.
  - `fecha: "29-07-2024"` → `"2024-07-29"`; `rutEmisor: "R.U.T.: 12.345.678-5"` → `"12345678-5"`.
  - `categoria` ausente → `"otro"`.

- [ ] **Step 2: Ejecutar y ver el fallo.**

- [ ] **Step 3: Implementar** `tipos.ts` (solo tipos) y `normalizarDocumento.ts`, portando `normalizarDocumento` del spike. Una entrada que no sea objeto se trata como `{}`. `index.ts` re-exporta tipos y funciones públicas.

- [ ] **Step 4: Ejecutar y ver que pasa.**

- [ ] **Step 5: Commit.** `git commit -m "Tipos del contrato y normalización del documento extraído"`.

---

### Task 3: validarDocumento

**Files:**
- Create: `packages/core/src/validar.ts`, `packages/core/test/fixtures/documentos.ts`
- Test: `packages/core/test/validar.test.ts`

**Interfaces:**
- Consumes: `DocumentoExtraido`, `Validacion`, `Hallazgo` de `tipos.ts`; `rutValido` de `normalizar.ts`.
- Produces: `validarDocumento(doc: DocumentoExtraido, opciones?: { hoy?: Date }): Validacion` (con `sugerencias: []` por ahora; la Tarea 4 las completa).

- [ ] **Step 1: Escribir los fixtures** en `documentos.ts`: `facturaReal` (6 líneas; subtotales 11895, 4214, 4214, 5182, 2752, 2752; netos de línea 9679, 3416, 3416, 4422, 2340, 2340; descuentos 2807, 995, 995, 1036, 550, 550; fletes 591, 197, 197, 276, 138, 138; neto 25613, IVA 4866, impuestos adicionales `IABA 10%` 1084 e `IABA 18%` 2382, total 33945, RUT `12345678-5`, folio `000123456`, fecha `2024-07-29`) y `boletaEjemplo` (total 30000, IVA 4790, un ítem 2 × 15000 = 30000, RUT `12345678-5`, fecha `2020-05-07`, `neto: null`).

- [ ] **Step 2: Escribir los tests que fallan** (`hoy` fijo en `2026-11-22`), con estas aserciones:
  - `facturaReal` → `ok === true`, sin errores ni advertencias.
  - `boletaEjemplo` → `ok === true`; con `neto: 0` sigue `ok === true` y sin `TIPO_INCOHERENTE` (un neto en 0 no cuenta como dato tributario).
  - Factura con `neto: 25513`, `iva: 4186`, `total: 33945` y `tipoDocumento: "boleta"` → errores con códigos `SUMA_ITEMS`, `IVA_NO_CUADRA`, `TOTAL_NO_CUADRA` y advertencia `TIPO_INCOHERENTE`.
  - `iva: 4865` con neto 25613 → sigue `ok` (tolerancia ±1).
  - `rutEmisor: "77.272.423-F"` → error `RUT_INVALIDO`.
  - Un monto `3.965` en un ítem → error `MONTO_NO_ENTERO` con `campo: "items[0].precioUnitario"` (Review Focus 1).
  - `fecha` una semana después de `hoy` → `FECHA_INVALIDA`; `fecha: null` → `FECHA_INVALIDA`; `fecha: "1999-01-01"` → `FECHA_INVALIDA` (Review Focus 3).
  - Factura con `items: []` → `SIN_ITEMS`; boleta con `items: []` → sin ese error.
  - Boleta con `iva: 5790` y total 30000 → `IVA_NO_CUADRA`.
  - Ítem con `cantidad: 3, precioUnitario: 3965, subtotal: 11800` → advertencia `LINEA_NO_CUADRA`; ítem con `subtotal − descuento + flete ≠ netoLinea` → `NETO_LINEA_NO_CUADRA`.
  - `folio: "0000000"` → advertencia `FOLIO_SOSPECHOSO`.
  - **Todo hallazgo trae `campo`**, para que la pantalla marque el campo exacto: `SUMA_ITEMS` → `neto` (en boleta, `total`), `IVA_NO_CUADRA` → `iva`, `TOTAL_NO_CUADRA` → `total`, `SIN_ITEMS` → `items`, `LINEA_NO_CUADRA` y `NETO_LINEA_NO_CUADRA` → `items[n].subtotal` / `items[n].netoLinea`, `TIPO_INCOHERENTE` → `tipoDocumento`, `FOLIO_SOSPECHOSO` → `folio`. (El spike no ponía `campo` en todos; esta tarea lo corrige.)

- [ ] **Step 3: Ejecutar y ver el fallo.**

- [ ] **Step 4: Implementar `validarDocumento`** portando las reglas de `spikes/nano-check/logic.js` y la tabla de la sección 3.2 del contrato. Tolerancias: suma de ítems `max(1, nº de ítems)`, IVA y total ±1, líneas ±1. Un documento se trata como factura si `tipoDocumento === "factura"` o si trae `neto > 0` e `iva` enteros.

- [ ] **Step 5: Ejecutar y ver que pasa.**

- [ ] **Step 6: Commit.** `git commit -m "Validación determinista de facturas y boletas con reglas tributarias chilenas"`.

---

### Task 4: Sugerencia de corrección del neto

**Files:**
- Modify: `packages/core/src/validar.ts`
- Test: `packages/core/test/validar.test.ts`

**Interfaces:**
- Consumes: `validarDocumento` de la Tarea 3.
- Produces: `Validacion.sugerencias` poblado con `{ campo: "neto", actual, sugerido, mensaje }`.

- [ ] **Step 1: Escribir los tests que fallan**:
  - `facturaReal` con `neto: 25813` y `iva: 4865` → `sugerencias` tiene un elemento con `sugerido === 25613` y `actual === 25813`.
  - `facturaReal` con el neto correcto → `sugerencias` vacío.
  - `facturaReal` con `neto: 25813`, `iva: 4186` y `total: 50000` → `sugerencias` vacío (sin señales que coincidan no se inventa nada).
  - `ok` sigue siendo `false` cuando hay sugerencia (la corrección no se aplica sola).

- [ ] **Step 2: Ejecutar y ver el fallo.**

- [ ] **Step 3: Implementar** la regla: solo para facturas con error `SUMA_ITEMS`, todos los ítems con `netoLinea` entero e `iva` entero. El candidato es la suma de los `netoLinea`. Se sugiere solo si `iva` ≈ `round(candidato × 0,19)` (±1) y, si hay `total`, este ≈ `candidato + exento + depositoEnvases + iva + Σ impuestosAdicionales` (±1).

- [ ] **Step 4: Ejecutar y ver que pasa.**

- [ ] **Step 5: Commit.** `git commit -m "Sugerencia de neto cuando coinciden la suma de líneas, el IVA y el total"`.

---

### Task 5: Lectura de la tabla por encabezados

**Files:**
- Create: `packages/core/src/tabla.ts`
- Test: `packages/core/test/tabla.test.ts`

**Interfaces:**
- Produces:
  - `type TablaCruda = { encabezados: string[]; filas: string[][] }`
  - `claveDeEncabezado(encabezado: string): string | null`
  - `tablaAItems(tabla: TablaCruda): { items: Record<string, unknown>[]; avisos: string[] }` (los ítems salen listos para `normalizarDocumento`).

- [ ] **Step 1: Escribir los tests que fallan**, con la tabla de seis líneas del spike (encabezados `COD`, `DESCRIPCIÓN`, `CAJ / BOT`, `P. UNIT.`, `SUB TOTAL`, `TASA DESCONTO`, `MONTO DESCONTO`, `FLETE`, `NETO`, `IMPTO ESPECIF.`, `TOTAL`, `BRUTO x BOT.`):
  - Cada columna cae en su campo: para la fila `["120145","Coca Cola","3/00","3.965","11.895","23,60","2.807","591","9.679","1.636","13.153","731"]`, el ítem tiene `cantidad: 3`, `precioUnitario: 3965`, `subtotal: 11895`, `descuento: 2807`, `flete: 591`, `netoLinea: 9679`, `impuestoEspecifico: 1636`.
  - `claveDeEncabezado("TASA DESCTO%") === null` y `claveDeEncabezado("TOTAL") === null` (se ignoran).
  - Una fila con menos celdas que encabezados genera un aviso que menciona el número de fila.
  - Encabezados que no se reconocen generan el aviso "No se reconoció ningún encabezado de columna.".
  - Insensible a mayúsculas y tildes: `claveDeEncabezado("Descripción") === "descripcion"`.

- [ ] **Step 2: Ejecutar y ver el fallo.**

- [ ] **Step 3: Implementar** portando `claveDeEncabezado` y `tablaAItems` del spike. El orden de las comprobaciones importa (tasa y bruto primero, "monto desc" antes que "sub total", "neto" antes que "total").

- [ ] **Step 4: Ejecutar y ver que pasa.**

- [ ] **Step 5: Commit.** `git commit -m "Lectura de la tabla de ítems asignando cada columna por su encabezado"`.

---

### Task 6: leerDocumento con consentimiento

**Files:**
- Create: `packages/core/src/leerDocumento.ts`
- Modify: `packages/core/src/index.ts`, `docs/superpowers/specs/2026-11-22-facturin-core-contract.md` (agregar el motivo `lectura-fallida` y la clase `ErrorLectura`)
- Test: `packages/core/test/leerDocumento.test.ts`

**Interfaces:**
- Consumes: `normalizarDocumento`, `validarDocumento`, tipos de `tipos.ts`.
- Produces:
  - `leerDocumento(imagen: Blob, opciones: OpcionesLectura): Promise<ResultadoLectura>`
  - `class ErrorLectura extends Error` (se lanza cuando falla la lectura en la nube, para que la interfaz ofrezca reintentar).

- [ ] **Step 1: Escribir los tests que fallan** con un `ProveedorIA` falso (`jest.fn()`) cuyo `extraer` devuelve el crudo de `facturaReal` o uno roto (`neto: 25513, iva: 4186`):
  1. Local disponible y lectura que cuadra → `estado: "ok"`, `procedencia: "dispositivo"`, `pedirConsentimientoNube` **no** se llama, `extraer` se llama una vez con `"dispositivo"`.
  2. Local no cuadra + consentimiento `true` + nube que cuadra → `ok`, `procedencia: "nube"`; el consentimiento se pidió con `{ tipo: "lectura-no-cuadra", validacion }`; `extraer` se llamó con `"dispositivo"` y después con `"nube"`.
  3. Local no cuadra + consentimiento `false` → `estado: "revisar"`, `procedencia: "dispositivo"`, `extraer` **nunca** con `"nube"`.
  4. Sin IA local + consentimiento `true` → se lee en la nube; motivo `{ tipo: "sin-ia-local" }`.
  5. Sin IA local + consentimiento `false` → `estado: "cancelado"` y `extraer` no se llama.
  6. El callback de consentimiento **rechaza** (`mockRejectedValue`) → se trata como `false`, `extraer` nunca con `"nube"` (Review Focus 4).
  7. `extraer` local lanza → se pide consentimiento con `{ tipo: "lectura-fallida" }`; si acepta, se lee en la nube (Review Focus 5).
  8. La nube también devuelve algo que no cuadra → `estado: "revisar"`, `procedencia: "nube"`.
  9. `extraer` en la nube lanza → `leerDocumento` rechaza con `ErrorLectura`.

- [ ] **Step 2: Ejecutar y ver el fallo.**

- [ ] **Step 3: Implementar `leerDocumento`** siguiendo el flujo de la sección 4 del contrato. Cada resultado de `extraer` pasa por `normalizarDocumento` y `validarDocumento` antes de decidir. Un consentimiento que lanza o rechaza se captura y se trata como `false`.

- [ ] **Step 4: Ejecutar y ver que pasa.** `npm test -w @facturin/core` completo.

- [ ] **Step 5: Actualizar el contrato** con el motivo `lectura-fallida` y `ErrorLectura`, y re-exportar desde `index.ts`.

- [ ] **Step 6: Commit.** `git commit -m "Orquestación híbrida: lectura local primero y nube solo con consentimiento"`.

---

### Task 7: Adaptador de Firebase AI Logic

**Files:**
- Create: `packages/core/src/firebase/index.ts`, `esquema.ts`, `proveedorFirebase.ts`, `docs/superpowers/notes/firebase-ai-api.md`
- Modify: `packages/core/package.json` (dependencia de peer `firebase@^13.4.0`)
- Test: `packages/core/test/proveedorFirebase.test.ts`

**Interfaces:**
- Consumes: `ProveedorIA`, `Procedencia` de `tipos.ts`.
- Produces:
  - `crearProveedorFirebase(ai: AI, config?: { modeloNube?: string }): ProveedorIA`
  - `activarIALocal(onProgreso: (fraccion: number) => void): Promise<void>`
  - `esquemaDocumento` (schema de salida estructurada para `responseSchema`).

- [ ] **Step 1: Verificar la API vigente (no asumir).** Leer la documentación de Firebase AI Logic para web con inferencia híbrida (https://firebase.google.com/docs/ai-logic/hybrid-on-device-inference) y confirmar contra el paquete instalado (`node_modules/firebase/ai`) los nombres exactos de: `getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode.ONLY_ON_DEVICE`, `InferenceMode.ONLY_IN_CLOUD`, cómo se inicializa el modelo local y qué nombre de modelo Flash-Lite es el vigente para la nube. Registrar los valores encontrados en `docs/superpowers/notes/firebase-ai-api.md`. **Si `ONLY_ON_DEVICE` u `ONLY_IN_CLOUD` no existen con esos nombres en la versión instalada, parar y avisar a la persona responsable del proyecto antes de seguir** (el diseño depende de ellos).

- [ ] **Step 2: Escribir los tests que fallan**, con `jest.mock("firebase/ai")`:
  - `extraer(imagen, "dispositivo")` llama a `getGenerativeModel` con `mode: InferenceMode.ONLY_ON_DEVICE` y **nunca** con `PREFER_ON_DEVICE`.
  - `extraer(imagen, "nube")` usa `ONLY_IN_CLOUD` y el modelo configurado.
  - Devuelve el JSON ya parseado de la respuesta (`JSON.parse(texto)`); si la respuesta no es JSON válido, rechaza con un error claro.
  - La imagen se envía como parte inline con su tipo MIME (`image/jpeg` o `image/png`); un tipo distinto rechaza antes de llamar al modelo.
  - `disponibleLocal()` devuelve `true` solo si `LanguageModel.availability(...)` responde `"available"`, y `false` si `LanguageModel` no existe.

- [ ] **Step 3: Ejecutar y ver el fallo.**

- [ ] **Step 4: Implementar** `crearProveedorFirebase`, `esquemaDocumento` (los campos de `DocumentoExtraido` con montos enteros, a partir del schema del spike) y `activarIALocal` (con barra de progreso; el spike usa `LanguageModel.create` con `monitor`). Debe invocarse desde un clic del usuario.

- [ ] **Step 5: Ejecutar y ver que pasa.** `npm test -w @facturin/core`.

- [ ] **Step 6: Commit.** `git commit -m "Adaptador de Firebase AI Logic con modos ONLY_ON_DEVICE y ONLY_IN_CLOUD"`.

---

### Task 8: App web con Firebase, App Check y estado de la IA local

**Files:**
- Create: `apps/web/package.json`, `next.config.ts`, `tsconfig.json`, `jest.config.js`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/lib/firebase.ts`, `src/lib/estadoIALocal.ts`
- Modify: `README.md` (comandos para instalar, probar y correr)
- Test: `apps/web/test/estadoIALocal.test.ts`

**Interfaces:**
- Consumes: `crearProveedorFirebase`, `activarIALocal` de `@facturin/core/firebase`.
- Produces:
  - `estadoIALocal(availability: string | undefined): { estado: "activa" | "falta-activar" | "descargando" | "no-disponible" | "no-soportado"; texto: string; puedeActivar: boolean }`
  - `inicializarFirebase(): { app: FirebaseApp; ai: AI }`

- [ ] **Step 1: Escribir los tests que fallan** de `estadoIALocal`, con los textos de la sección 3.1 del documento de funcionamiento:
  - `"available"` → `estado: "activa"`, `puedeActivar: false`.
  - `"downloadable"` → `estado: "falta-activar"`, `puedeActivar: true`.
  - `"downloading"` → `estado: "descargando"`.
  - `"unavailable"` → `estado: "no-disponible"`, `texto` contiene "se leerán en la nube" y "tu permiso".
  - `undefined` (la API no existe) → `estado: "no-soportado"`.
  - Un valor desconocido → `no-soportado`, sin lanzar.

- [ ] **Step 2: Ejecutar y ver el fallo.**

- [ ] **Step 3: Implementar `estadoIALocal.ts`** y la app: `next.config.ts` con `output: "export"` y `transpilePackages: ["@facturin/core"]`; dependencias `next@^16`, `react@^19`, `react-dom@^19`, `firebase@^13.4.0`, `@facturin/core` (`"*"`). `lib/firebase.ts` lee las variables `NEXT_PUBLIC_FIREBASE_*` y `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY`; en desarrollo define `self.FIREBASE_APPCHECK_DEBUG_TOKEN = true` **antes** de inicializar App Check con `ReCaptchaEnterpriseProvider` y token con renovación automática; crea `getAI` con `GoogleAIBackend`. `page.tsx`: panel con el estado de la IA local (desde `LanguageModel.availability`), el botón **Activar IA local** (que llama a `activarIALocal` con barra de progreso) y el contador 🔒/☁️ en cero. Sin comentarios en HTML/CSS.

- [ ] **Step 4: Ejecutar tests y build.** `npm test` desde la raíz (todo en verde) y `npm run build -w apps/web`; debe generar `apps/web/out/index.html`.

- [ ] **Step 5: Verificación manual en Google Chrome.** `npm run dev -w apps/web`, abrir `http://localhost:3000`: el panel debe mostrar el estado real de Gemini Nano, la consola debe imprimir el debug token de App Check, y el botón **Activar IA local** debe crear la sesión. La persona responsable registra ese token en la consola de Firebase (App Check → Administrar tokens de depuración).

- [ ] **Step 6: Commit.** `git commit -m "App web con Firebase AI Logic, App Check y estado de la IA local"`.

---

### Task 9: Registro del historial y exportador CSV

**Files:**
- Modify: `packages/core/src/tipos.ts` (agregar `OrigenRegistro` y `RegistroDocumento`), `packages/core/src/index.ts`
- Create: `packages/core/src/csv.ts`
- Test: `packages/core/test/csv.test.ts`

**Interfaces:**
- Consumes: `DocumentoExtraido`, `Validacion`, `Procedencia` de `tipos.ts`.
- Produces:
  - `type OrigenRegistro = Procedencia | "manual"`
  - `interface RegistroDocumento { id: string; creadoEn: string; documento: DocumentoExtraido; validacion: Validacion; procedencia: OrigenRegistro; editadoPorUsuario: boolean; imagen?: Blob }` (`creadoEn` en ISO 8601)
  - `exportarCsv(registros: RegistroDocumento[], opciones?: { separador?: ";" | ","; conBom?: boolean }): string` (por defecto `separador: ";"` y `conBom: true`, que es lo que abre bien en Excel en español).

- [ ] **Step 1: Escribir los tests que fallan**, con registros construidos desde `facturaReal` y `boletaEjemplo`:
  - La primera línea es exactamente `fecha;folio;emisor;rutEmisor;tipoDocumento;procedencia;codigo;descripcion;cantidad;precioUnitario;subtotal;descuento;flete;netoLinea;impuestoEspecifico;neto;iva;total`.
  - Una fila por ítem, repitiendo los datos de cabecera: `facturaReal` produce 6 filas de datos; las líneas terminan en `\r\n`.
  - Un documento sin ítems produce **una** fila con las columnas de ítem vacías.
  - Montos como enteros sin separador de miles (`11895`, no `11.895`); un `null` queda como celda vacía; `fecha` en ISO.
  - Un valor con `;`, comillas o salto de línea se entrecomilla y las comillas se duplican (`"a;b"`, `"di ""hola"""`).
  - **Inyección de fórmulas (Review Focus 4):** una `descripcion` que empieza con `=`, `+`, `-` o `@` (por ejemplo `=HYPERLINK("http://x")`) sale con un apóstrofo delante (`'=HYPERLINK(...)`); aplica a las columnas de texto (`emisor`, `codigo`, `descripcion`, `folio`), no a los montos.
  - Con `conBom` por defecto el resultado empieza con `"﻿"`; con `conBom: false`, no.
  - `separador: ","` separa con comas; `procedencia` sale como `dispositivo`, `nube` o `manual`.
  - Una lista vacía produce solo la línea de encabezado.

- [ ] **Step 2: Ejecutar y ver el fallo.**

- [ ] **Step 3: Implementar** `exportarCsv` y agregar los tipos nuevos a `tipos.ts`. Una función pequeña `celda(valor: string | number | null, esTexto: boolean): string` concentra el entrecomillado y el apóstrofo.

- [ ] **Step 4: Ejecutar y ver que pasa.**

- [ ] **Step 5: Commit.** `git commit -m "Exportador CSV con una fila por ítem y protección contra inyección de fórmulas"`.

---

### Task 10: Repositorio del historial en IndexedDB

**Files:**
- Create: `packages/core/src/repositorio.ts`, `apps/web/src/data/repositorioIndexedDB.ts`
- Modify: `packages/core/src/index.ts`, `apps/web/package.json` (devDependency `fake-indexeddb`)
- Test: `apps/web/test/repositorioIndexedDB.test.ts`

**Interfaces:**
- Consumes: `RegistroDocumento`, `OrigenRegistro`, `DocumentoExtraido`, `Validacion` de `tipos.ts`.
- Produces (en `repositorio.ts`, sin dependencias del navegador):
  ```ts
  interface FiltroDocumentos { desde?: string; hasta?: string; emisor?: string; procedencia?: OrigenRegistro }
  type NuevoRegistro = Omit<RegistroDocumento, "id" | "creadoEn">
  interface RepositorioDocumentos {
    guardar(registro: NuevoRegistro): Promise<RegistroDocumento>
    obtener(id: string): Promise<RegistroDocumento | null>
    listar(filtro?: FiltroDocumentos): Promise<RegistroDocumento[]>
    actualizar(id: string, cambios: Partial<Pick<RegistroDocumento, "documento" | "validacion" | "editadoPorUsuario">>): Promise<RegistroDocumento>
    eliminar(id: string): Promise<void>
    contarPorProcedencia(): Promise<Record<OrigenRegistro, number>>
  }
  class ErrorAlmacenamiento extends Error {}
  ```
- Produces (en `repositorioIndexedDB.ts`): `crearRepositorioIndexedDB(nombreBd?: string): RepositorioDocumentos`.

- [ ] **Step 1: Escribir los tests que fallan**, con `fake-indexeddb/auto`:
  - `guardar` devuelve un registro con `id` (UUID) y `creadoEn` en ISO; `obtener(id)` lo devuelve igual; `obtener("no-existe")` devuelve `null`.
  - `listar()` devuelve los más recientes primero.
  - `listar` filtra por `procedencia`, por `emisor` (coincidencia parcial sin distinguir mayúsculas), y por rango `desde`/`hasta` sobre `documento.fecha`.
  - `contarPorProcedencia()` devuelve `{ dispositivo, nube, manual }` con ceros donde no hay registros.
  - `actualizar` cambia `documento` y conserva `id` y `creadoEn`; actualizar un id inexistente rechaza con `ErrorAlmacenamiento`.
  - `eliminar` quita el registro; eliminar uno inexistente no falla.
  - Un registro con `imagen` (Blob) se recupera con el mismo `size` y `type`. **Decisión:** internamente la imagen se guarda como `{ tipo, datos: ArrayBuffer }` y se reconstruye el `Blob` al leer, para no depender de que el motor sepa clonar `Blob`.
  - **Almacenamiento no disponible (Review Focus 5):** si `indexedDB.open` falla (simulado con un `indexedDB` que lanza), `guardar` rechaza con `ErrorAlmacenamiento` y un mensaje en español ("No se pudo acceder al almacenamiento del navegador.").

- [ ] **Step 2: Ejecutar y ver el fallo.**

- [ ] **Step 3: Implementar** `repositorio.ts` (interfaces, `ErrorAlmacenamiento`) e `repositorioIndexedDB.ts`, con un almacén de objetos `documentos` (clave `id`) e índices por `creadoEn`. Cualquier error de IndexedDB se envuelve en `ErrorAlmacenamiento`. El nombre de la base por defecto es `facturin`.

- [ ] **Step 4: Ejecutar y ver que pasa.** `npm test` desde la raíz.

- [ ] **Step 5: Commit.** `git commit -m "Repositorio del historial en IndexedDB con filtros y contadores por procedencia"`.

---

### Task 11: Controlador del flujo de lectura

**Files:**
- Create: `packages/core/src/flujo.ts`
- Modify: `packages/core/src/index.ts`, `docs/superpowers/specs/2026-11-23-facturin-api-para-pantallas.md`
- Test: `packages/core/test/flujo.test.ts`

**Interfaces:**
- Consumes: `leerDocumento`, `validarDocumento`, `ErrorLectura`, `ProveedorIA`, `MotivoEscalamiento`, `DocumentoExtraido`, `Validacion`, `OrigenRegistro`, `RegistroDocumento`, `RepositorioDocumentos`.
- Produces:
  ```ts
  type EstadoFlujo =
    | { fase: "inicio" }
    | { fase: "leyendo"; destino: Procedencia }
    | { fase: "consentimiento"; motivo: MotivoEscalamiento }
    | { fase: "revision"; documento: DocumentoExtraido; validacion: Validacion; procedencia: OrigenRegistro; lectura: "ok" | "revisar" | "manual" }
    | { fase: "manual" }
    | { fase: "error"; mensaje: string; reintentable: boolean }
    | { fase: "guardado"; id: string }

  interface ControladorFlujo {
    estado(): EstadoFlujo
    suscribirse(oyente: (estado: EstadoFlujo) => void): () => void
    procesar(imagen: Blob): Promise<void>
    responderConsentimiento(acepta: boolean): void
    cancelar(): void
    iniciarManual(): void
    guardar(documento: DocumentoExtraido): Promise<RegistroDocumento>
    reiniciar(): void
  }

  crearControladorFlujo(deps: { proveedor: ProveedorIA; repositorio: RepositorioDocumentos; hoy?: () => Date }): ControladorFlujo
  ```

- [ ] **Step 1: Escribir los tests que fallan**, con un proveedor falso y un repositorio en memoria:
  1. Flujo local feliz: `procesar` pasa por `leyendo` (destino `dispositivo`) y termina en `revision` con `lectura: "ok"` y `procedencia: "dispositivo"`.
  2. Escalamiento: la lectura local no cuadra → fase `consentimiento` con motivo `lectura-no-cuadra`; `responderConsentimiento(true)` → `leyendo` con destino `nube` → `revision` con `procedencia: "nube"`.
  3. `responderConsentimiento(false)` → `revision` con `lectura: "revisar"` y `procedencia: "dispositivo"`; el proveedor **nunca** se llama con `"nube"`.
  4. Sin IA local y consentimiento rechazado → fase `manual`.
  5. `cancelar()` durante `leyendo` → `inicio`, y un resultado que llega tarde del proveedor **no** cambia el estado.
  6. `cancelar()` con el diálogo de consentimiento abierto → `inicio`, el consentimiento pendiente se resuelve como `false` y nunca se llama a la nube (Review Focus 3).
  7. La lectura en la nube lanza `ErrorLectura` → fase `error` con `reintentable: true`.
  8. `guardar(documento)`: valida de nuevo con `validarDocumento`, llama a `repositorio.guardar` con `editadoPorUsuario: true` si el documento difiere del leído y `false` si es idéntico, y pasa a `guardado` con el `id`; el `RegistroDocumento` devuelto lleva la validación recalculada.
  9. Si el repositorio rechaza con `ErrorAlmacenamiento`, `guardar` rechaza y la fase **sigue siendo `revision`**, con el documento intacto (Review Focus 5).
  10. `iniciarManual()` → `revision` con un documento vacío (`tipoDocumento: "otro"`), `procedencia: "manual"` y `lectura: "manual"`.
  11. Llamar a `procesar` mientras hay una lectura en curso rechaza con `Error("Ya hay una lectura en curso.")`.
  12. `suscribirse` notifica cada cambio de estado; tras llamar a la función de baja deja de notificar.
  13. `responderConsentimiento` sin diálogo pendiente no hace nada ni lanza.

- [ ] **Step 2: Ejecutar y ver el fallo.**

- [ ] **Step 3: Implementar `crearControladorFlujo`** envolviendo `leerDocumento`. El callback `pedirConsentimientoNube` cambia a la fase `consentimiento` y devuelve una promesa que `responderConsentimiento` o `cancelar` resuelven. Un contador de "generación" invalida los resultados tardíos de una lectura cancelada. `guardar` determina `editadoPorUsuario` comparando el documento enviado con el leído (comparación estructural).

- [ ] **Step 4: Verificar la guía de la API para las pantallas.** `docs/superpowers/specs/2026-11-23-facturin-api-para-pantallas.md` ya existe (se escribió antes de implementar para que Augusto maquete en paralelo). Comparar sus firmas con el código implementado y corregir el documento si algo cambió, avisando a Augusto de cada cambio.

- [ ] **Step 5: Ejecutar y ver que pasa.** `npm test` desde la raíz.

- [ ] **Step 6: Commit.** `git commit -m "Controlador del flujo de lectura y guía de la API para las pantallas"`.

---

## Fuera de este plan

Pantallas, estilos y navegación (a cargo de Augusto con la guía de pantallas y su system design); PWA instalable y captura por cámara; lectura por zonas dentro del adaptador y detección automática de zonas; despliegue en Firebase Hosting, activación de la verificación obligatoria de App Check, README final y diagrama de arquitectura (plan 3, sábado 28); pruebas con las 15–20 facturas y boletas reales y ajuste de tolerancias (plan 3, viernes 27).

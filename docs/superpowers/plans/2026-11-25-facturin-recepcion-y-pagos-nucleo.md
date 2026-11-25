# Recepción y pagos (núcleo, datos y lectura) — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar el cálculo, el almacenamiento y la lectura que necesitan las pantallas de recepción y pagos.

**Architecture:** Funciones puras en `packages/core` (`recepcion/`, `pagos/`), dos campos opcionales en cada registro (`recepcion`, `pago`) y un repositorio de plazos sobre el almacén `ajustes` que ya existe. La IA solo copia la condición de pago y el vencimiento; los números y las fechas los calcula el código.

**Tech Stack:** TypeScript, Jest con ts-jest, IndexedDB (`fake-indexeddb` en pruebas), Firebase AI Logic.

**Spec:** `docs/superpowers/specs/2026-11-25-facturin-recepcion-y-pagos-design.md`

**Fuera de este plan (Augusto, front):** pantallas, textos, navegación, los cuatro fallos de la sección 2 del diseño y la llamada a `cargarConfigRemota()`.

## Global Constraints

- Entrega: lunes 30-nov, 19:00 de Chile.
- `packages/core` no depende de DOM ni de Firebase (salvo `packages/core/src/firebase/`).
- Sin migración: `VERSION_BASE` sigue en 2 y los registros existentes abren sin cambios.
- Los campos nuevos son opcionales en los tipos.
- La IA no calcula montos ni fechas.
- Sin pagos parciales, notificaciones ni bancos.
- Montos en pesos enteros. Fechas como texto ISO `AAAA-MM-DD`.
- Sin comentarios en HTML ni CSS. Textos en español con "tú", sin voseo.
- Commits en español, descriptivos, sin ninguna atribución a Claude.
- Comandos desde la raíz, con `export PATH=$HOME/.nvm/versions/node/v22.23.4/bin:$PATH`.

## Review Focus

1. Vencimiento impreso anterior a la fecha de emisión (mala lectura): se ignora y se usa la siguiente fuente. Tarea 3.
2. La misma factura guardada dos veces con el folio escrito con y sin ceros a la izquierda: la deuda se cuenta una vez. Tarea 5.
3. La primera copia de una factura sin plazo y la segunda con plazo: la deuda sigue en el total, una sola vez. Tarea 5.
4. Editar los datos de una factura ya contada y con plazo: no se pierden `recepcion` ni `pago`. Tarea 2.
5. Línea con cantidad `null` o `0`, o con todo recibido: no hay división por cero ni diferencia falsa. Tarea 1.

---

### Task 1: Tipos, monto faltante y guía para las pantallas

**Files:**
- Modify: `packages/core/src/tipos.ts`, `packages/core/src/index.ts`
- Create: `packages/core/src/recepcion/faltante.ts`
- Modify: `docs/superpowers/specs/2026-11-23-facturin-api-para-pantallas.md` (nueva sección 10)
- Test: `packages/core/test/recepcion/faltante.test.ts`

**Interfaces:**
- Consumes: `ItemDocumento`.
- Produces: en `tipos.ts`, `MotivoDiferencia = "falta" | "danado"`, y `Diferencia`, `Recepcion`, `Pago` tal como en la sección 6 del diseño; `DocumentoExtraido.plazoDias?: number | null`, `DocumentoExtraido.fechaVencimiento?: string | null`; `RegistroDocumento.recepcion?: Recepcion`, `RegistroDocumento.pago?: Pago`.
- Produces: `montoFaltante(item: ItemDocumento, recibido: number): number | null` y `crearDiferencia(items: ItemDocumento[], indice: number, recibido: number, motivo: MotivoDiferencia): Diferencia | null`.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
const item = (c: Partial<ItemDocumento>): ItemDocumento => ({
  codigo: null, descripcion: "Producto", cantidad: null, precioUnitario: null, subtotal: null,
  descuento: null, flete: null, netoLinea: null, impuestoEspecifico: null, ...c,
});

test("proporcional con IVA sobre el neto de línea", () => {
  expect(montoFaltante(item({ cantidad: 12, netoLinea: 24120 }), 10)).toBe(4784);
});
test("el impuesto específico se suma sin IVA", () => {
  const linea = item({ cantidad: 2, netoLinea: 4422, impuestoEspecifico: 746 });
  expect(montoFaltante(linea, 1)).toBe(3004);
  expect(montoFaltante(linea, 0)).toBe(6008);
});
test("sin neto de línea usa subtotal − descuento + flete", () => {
  expect(montoFaltante(item({ cantidad: 2, subtotal: 5182, descuento: 1036, flete: 276 }), 0)).toBe(5262);
});
test("sin subtotal usa cantidad × precio", () => {
  expect(montoFaltante(item({ cantidad: 3, precioUnitario: 1000 }), 2)).toBe(1190);
});
test("sin base no hay monto", () => {
  expect(montoFaltante(item({ cantidad: 3 }), 1)).toBeNull();
});
test("todo recibido es 0; cantidad 0 es null", () => {
  expect(montoFaltante(item({ cantidad: 3, netoLinea: 300 }), 3)).toBe(0);
  expect(montoFaltante(item({ cantidad: 0, netoLinea: 300 }), 0)).toBeNull();
});
test("sin cantidad: no llegó vale la línea completa; llegó vale 0", () => {
  expect(montoFaltante(item({ netoLinea: 1000 }), 0)).toBe(1190);
  expect(montoFaltante(item({ netoLinea: 1000 }), 1)).toBe(0);
});
test("crearDiferencia copia descripción, cantidad y monto", () => {
  expect(crearDiferencia([item({ descripcion: "Aceite", cantidad: 12, netoLinea: 24120 })], 0, 10, "falta")).toEqual(
    { indice: 0, descripcion: "Aceite", facturado: 12, recibido: 10, motivo: "falta", montoAproximado: 4784 });
});
test("no hay diferencia si llegó todo, ni sin cantidad cuando llegó", () => {
  expect(crearDiferencia([item({ cantidad: 3 })], 0, 3, "falta")).toBeNull();
  expect(crearDiferencia([item({})], 0, 1, "falta")).toBeNull();
});
test.each([-1, 4, Number.NaN])("rechaza recibido %p", (recibido) => {
  expect(() => crearDiferencia([item({ cantidad: 3 })], 0, recibido, "falta")).toThrow(RangeError);
});
test("rechaza un índice sin ítem", () => {
  expect(() => crearDiferencia([], 0, 0, "falta")).toThrow(RangeError);
});
```

- [ ] **Step 2: Ver que fallan** — `npm test -w packages/core -- faltante` → FAIL, módulo inexistente.
- [ ] **Step 3: Agregar los tipos e implementar** `faltante.ts`. Fórmula de la sección 7.2: base = `netoLinea`, o `subtotal − (descuento ?? 0) + (flete ?? 0)`, o `cantidad × precioUnitario`; base `null` o `<= 0` da `null`; `Math.round((base × 1.19 + (impuestoEspecifico ?? 0)) × (cantidad − recibido) / cantidad)`; `recibido >= cantidad` da 0. Exportar desde `index.ts`.
- [ ] **Step 4: Ver que pasan** — `npm test` → todo en verde.
- [ ] **Step 5: Escribir la sección 10 de la guía de pantallas** con los tipos y **todas** las firmas de las tareas 1 a 7 (copiarlas de los bloques *Interfaces*), qué función usa cada pantalla, las reglas de las secciones 7.1 a 7.6 que la pantalla debe respetar y una línea que diga qué tareas ya están en `main`.
- [ ] **Step 6: Commit** — `git commit -m "Tipos de recepción y pago, monto faltante y guía para las pantallas"`

### Task 2: Guardar recepción y pago

**Files:**
- Modify: `packages/core/src/repositorio.ts`, `apps/web/src/data/repositorioIndexedDB.ts`
- Test: `apps/web/test/repositorioIndexedDB.test.ts`

**Interfaces:**
- Consumes: `Recepcion`, `Pago`.
- Produces: `RepositorioDocumentos.actualizar(id, cambios)` acepta `"documento" | "validacion" | "editadoPorUsuario" | "recepcion" | "pago"`. Un campo ausente o `undefined` no se toca.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
const recepcion = { revisadaEn: "2026-11-25T12:00:00.000Z", diferencias: [] };
const pago = { plazoDias: 30, vencimiento: "2026-12-24", pagadoEn: null };

test("actualizar guarda recepción y pago", async () => {
  const repo = crear();
  const { id } = await repo.guardar(nuevo());
  await repo.actualizar(id, { recepcion, pago });
  expect(await repo.obtener(id)).toMatchObject({ recepcion, pago });
});
test("editar el documento conserva recepción y pago", async () => {
  const repo = crear();
  const { id, documento } = await repo.guardar(nuevo());
  await repo.actualizar(id, { recepcion, pago });
  await repo.actualizar(id, { documento: { ...documento, folio: "2" } });
  expect(await repo.obtener(id)).toMatchObject({ recepcion, pago, documento: { folio: "2" } });
});
test("marcar pagada y deshacer", async () => {
  const repo = crear();
  const { id } = await repo.guardar(nuevo());
  await repo.actualizar(id, { pago: { ...pago, pagadoEn: "2026-11-26T10:00:00.000Z" } });
  await repo.actualizar(id, { pago });
  expect((await repo.obtener(id))?.pago?.pagadoEn).toBeNull();
});
```

`nuevo()` es el constructor de `NuevoRegistro` que ya use el archivo; si no existe, crearlo con `facturaReal`.

- [ ] **Step 2: Ver que fallan** — `npm test -w apps/web -- repositorioIndexedDB` → FAIL.
- [ ] **Step 3: Ampliar el tipo de `cambios` y copiar `recepcion` y `pago`** en `actualizar`.
- [ ] **Step 4: Ver que pasan** — `npm test` y `npm run build -w apps/web` → verde.
- [ ] **Step 5: Commit** — `git commit -m "El historial guarda la recepción y el pago de cada factura"`

### Task 3: Vencimiento y plazo sugerido

**Files:**
- Create: `packages/core/src/pagos/vencimiento.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/pagos/vencimiento.test.ts`

**Interfaces:**
- Produces: `fechaLocal(ahora: Date): string`; `calcularVencimiento(fecha: string, plazoDias: number): string | null`; `interface SugerenciaPago { origen: "factura" | "condicion" | "proveedor" | "ninguno"; plazoDias: number | null; vencimiento: string | null }`; `sugerirPago(documento: DocumentoExtraido, plazoRecordado: number | null): SugerenciaPago`.

- [ ] **Step 1: Escribir las pruebas que fallan** (`doc(c)` = `{ ...facturaReal, fecha: "2026-11-24", ...c }`)

```ts
test.each([
  ["2026-11-24", 30, "2026-12-24"], ["2026-11-24", 60, "2027-01-23"], ["2027-01-31", 30, "2027-03-02"],
  ["2028-02-28", 1, "2028-02-29"], ["2026-11-24", 0, "2026-11-24"],
])("%s + %i días", (f, d, esperado) => expect(calcularVencimiento(f, d)).toBe(esperado));
test.each([["2026-02-30", 30], ["24-11-2026", 30], ["2026-11-24", -1], ["2026-11-24", 1.5]])(
  "rechaza %s, %p", (f, d) => expect(calcularVencimiento(f, d)).toBeNull());
test("fechaLocal usa la fecha del equipo, no UTC", () => {
  expect(fechaLocal(new Date(2026, 10, 24, 23, 44))).toBe("2026-11-24");
});
test("el vencimiento impreso manda", () => {
  expect(sugerirPago(doc({ fechaVencimiento: "2027-01-05", plazoDias: 30 }), 60))
    .toEqual({ origen: "factura", plazoDias: 30, vencimiento: "2027-01-05" });
});
test("un vencimiento anterior a la emisión se ignora", () => {
  expect(sugerirPago(doc({ fechaVencimiento: "2026-01-05" }), 60))
    .toEqual({ origen: "proveedor", plazoDias: 60, vencimiento: "2027-01-23" });
});
test("la condición leída gana al plazo recordado, y contado es 0", () => {
  expect(sugerirPago(doc({ plazoDias: 0 }), 60)).toEqual({ origen: "condicion", plazoDias: 0, vencimiento: "2026-11-24" });
});
test("sin fecha de emisión hay plazo pero no vencimiento", () => {
  expect(sugerirPago(doc({ fecha: null }), 30)).toEqual({ origen: "proveedor", plazoDias: 30, vencimiento: null });
});
test("sin datos no sugiere", () => {
  expect(sugerirPago(doc({}), null)).toEqual({ origen: "ninguno", plazoDias: null, vencimiento: null });
});
```

- [ ] **Step 2: Ver que fallan** — `npm test -w packages/core -- vencimiento` → FAIL.
- [ ] **Step 3: Implementar.** Aritmética en UTC sobre la fecha ISO validada; `fechaLocal` con `getFullYear`, `getMonth`, `getDate`. Precedencia de la sección 7.4. El plazo 0 es un valor, no ausencia. Exportar.
- [ ] **Step 4: Ver que pasan** — `npm test`.
- [ ] **Step 5: Commit** — `git commit -m "Vencimiento de facturas y plazo sugerido"`

### Task 4: Plazo recordado por proveedor

**Files:**
- Create: `packages/core/src/pagos/repositorioPlazos.ts`, `apps/web/src/data/repositorioPlazos.ts`
- Modify: `packages/core/src/index.ts`, `apps/web/src/lib/controlador.ts`
- Test: `apps/web/test/repositorioPlazos.test.ts`

**Interfaces:**
- Produces: `interface RepositorioPlazos { obtenerPlazo(rutEmisor: string): Promise<number | null>; guardarPlazo(rutEmisor: string, plazoDias: number): Promise<void> }`; `crearRepositorioPlazos(nombreBd = "facturin"): RepositorioPlazos`; en `controlador.ts`, `obtenerPrecios(): RepositorioPrecios` y `obtenerPlazos(): RepositorioPlazos`, que funcionan sin Firebase, como `obtenerRepositorio()`. `obtenerControlador().precios` sigue existiendo y devuelve la misma instancia.

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
test("parte en null, guarda y reemplaza por proveedor", async () => {
  const repo = crear();
  expect(await repo.obtenerPlazo("76123456-7")).toBeNull();
  await repo.guardarPlazo("76123456-7", 30);
  await repo.guardarPlazo("76123456-7", 60);
  await repo.guardarPlazo("12345678-5", 0);
  expect(await repo.obtenerPlazo("76123456-7")).toBe(60);
  expect(await repo.obtenerPlazo("12345678-5")).toBe(0);
});
test.each([-1, 1.5, 366, Number.NaN])("rechaza el plazo %p", async (d) => {
  await expect(crear().guardarPlazo("76123456-7", d)).rejects.toThrow();
});
test("rechaza un RUT vacío", async () => {
  await expect(crear().guardarPlazo("  ", 30)).rejects.toThrow();
});
test("no pisa el margen objetivo del mismo almacén", async () => {
  const nombre = `plazos-margen-${Math.random()}`;
  await crearRepositorioPrecios(nombre).fijarMargenObjetivo(30);
  await crearRepositorioPlazos(nombre).guardarPlazo("76123456-7", 30);
  expect(await crearRepositorioPrecios(nombre).obtenerMargenObjetivo()).toBe(30);
});
```

- [ ] **Step 2: Ver que fallan** — `npm test -w apps/web -- repositorioPlazos` → FAIL.
- [ ] **Step 3: Implementar** sobre `ALMACEN_AJUSTES` con `{ nombre: "plazo:<rut>", valor }`, siguiendo `repositorioPrecios.ts`; agregar las dos funciones al controlador.
- [ ] **Step 4: Ver que pasan** — `npm test` y `npm run build -w apps/web`.
- [ ] **Step 5: Commit** — `git commit -m "El plazo de pago se recuerda por proveedor"`

### Task 5: Resumen de pagos

**Files:**
- Create: `packages/core/src/pagos/resumen.ts`, `packages/core/src/costos/folio.ts`
- Modify: `packages/core/src/costos/repetida.ts`, `packages/core/src/index.ts`
- Test: `packages/core/test/pagos/resumen.test.ts`, `packages/core/test/costos/repetida.test.ts`

**Interfaces:**
- Consumes: `calcularVencimiento`, `RegistroDocumento.pago`.
- Produces: `claveFolio(folio: string | null): string | null` (sin espacios ni ceros a la izquierda; `null` si queda vacío); `interface PagoListado { registro: RegistroDocumento; repetida: boolean }`; `interface ResumenPagos { vencidas: PagoListado[]; proximas: PagoListado[]; posteriores: PagoListado[]; sinPlazo: PagoListado[]; pagadas: PagoListado[]; totalPorPagar: number; totalVencido: number; totalProximas: number }`; `resumenPagos(registros: RegistroDocumento[], hoy: string): ResumenPagos`.

- [ ] **Step 1: Escribir las pruebas que fallan.** `reg(id, c)` arma una factura con `rutEmisor "76123456-7"`, folio igual a `id`, total 1000, `creadoEn` creciente y el `pago` indicado. `hoy = "2026-11-25"`; `vence(f)` = `{ plazoDias: 30, vencimiento: f, pagadoEn: null }`.

```ts
test("agrupa por vencimiento con los límites hoy y hoy + 7", () => {
  const r = resumenPagos([reg("1", vence("2026-11-24")), reg("2", vence("2026-11-25")),
    reg("3", vence("2026-12-02")), reg("4", vence("2026-12-03")), reg("5"),
    reg("6", { ...vence("2026-11-01"), pagadoEn: "2026-11-02T00:00:00.000Z" })], hoy);
  const ids = (g: PagoListado[]) => g.map((p) => p.registro.id);
  expect([ids(r.vencidas), ids(r.proximas), ids(r.posteriores), ids(r.sinPlazo), ids(r.pagadas)])
    .toEqual([["1"], ["2", "3"], ["4"], ["5"], ["6"]]);
  expect([r.totalVencido, r.totalProximas, r.totalPorPagar]).toEqual([1000, 2000, 4000]);
});
test("ignora boletas y documentos 'otro'", () => { /* una boleta y un 'otro' con pago: todos los grupos vacíos, totales 0 */ });
test("folio con y sin ceros a la izquierda cuenta una vez", () => {
  // folios "0048" y "48", ambas vencen "2026-12-01": totalPorPagar 1000; repetida [false, true]
});
test("si la primera copia no tiene plazo, cuenta la que sí lo tiene", () => {
  // primera sin pago, segunda con vence("2026-12-01"), mismo folio: totalPorPagar 1000; la primera queda repetida
});
test("si una copia ya está pagada, la otra no suma", () => {
  // primera pagada, segunda pendiente, mismo folio: totalPorPagar 0; la segunda queda repetida
});
test("mismo folio de otro proveedor no es repetida", () => { /* totalPorPagar 2000 */ });
test("sin total se lista y suma 0", () => { /* total null con vencimiento: aparece, totalPorPagar 0 */ });
```

Escribir el cuerpo de cada prueba comentada con esas aserciones. En `repetida.test.ts` agregar: folios `"0048213"` y `"48213"` del mismo emisor dan `regla: "mismo-folio"`.

- [ ] **Step 2: Ver que fallan** — `npm test -w packages/core -- resumen repetida` → FAIL.
- [ ] **Step 3: Implementar.** Entre copias (mismo `rutEmisor` y `claveFolio`), cuenta la primera guardada que tenga `pago`, o la primera guardada si ninguna lo tiene; las demás quedan `repetida: true` y no suman. Orden: vencidas, próximas y posteriores por vencimiento ascendente; sin plazo por `creadoEn` descendente; pagadas por `pagadoEn` descendente. Usar `claveFolio` en `detectarRepetida`.
- [ ] **Step 4: Ver que pasan** — `npm test`.
- [ ] **Step 5: Commit** — `git commit -m "Resumen de pagos pendientes sin contar facturas repetidas"`

### Task 6: Mensaje al proveedor

**Files:**
- Create: `packages/core/src/recepcion/mensaje.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/test/recepcion/mensaje.test.ts`

**Interfaces:**
- Consumes: `Recepcion`, `Idioma`.
- Produces: `mensajeProveedor(documento: DocumentoExtraido, recepcion: Recepcion, idioma: Idioma): string`; `""` si no hay diferencias.

Texto exacto en español (líneas separadas por `\n`):

```
Hola. Recibimos la factura N° {folio} del {dd-mm-aaaa}. Encontramos estas diferencias:
- {descripcion}: facturaron {facturado}, recibimos bien {recibido}. Faltan: {n} (aprox. ${monto} con IVA)
¿Pueden reponer o enviar la nota de crédito? Gracias.
```

En inglés:

```
Hello. We received invoice No. {folio} dated {dd-mm-yyyy}. We found these differences:
- {descripcion}: billed {facturado}, received in good condition {recibido}. Missing: {n} (about ${monto} incl. VAT)
Could you replace the items or send a credit note? Thank you.
```

Variantes: motivo `danado` cambia `Faltan:` por `Dañados:` (`Damaged:`). `facturado` `null`: la línea es `- {descripcion}: no llegó` (`did not arrive`), o `llegó dañado` (`arrived damaged`). `montoAproximado` `null`: se omite el paréntesis. Sin folio: `Recibimos su factura` (`We received your invoice`). Sin fecha: se omite `del …` (`dated …`). Montos con punto de miles en ambos idiomas.

- [ ] **Step 1: Escribir las pruebas que fallan**, comparando la cadena completa con `toBe`: una en cada idioma con folio `"1024"`, fecha `"2026-11-24"` y la diferencia de Aceite 12/10 con monto 4784 (`$4.784`); y una por cada variante, más `diferencias: []` → `""`.
- [ ] **Step 2: Ver que fallan** — `npm test -w packages/core -- mensaje` → FAIL.
- [ ] **Step 3: Implementar** con una tabla de frases por idioma dentro del archivo. Exportar.
- [ ] **Step 4: Ver que pasan** — `npm test`.
- [ ] **Step 5: Commit** — `git commit -m "Mensaje al proveedor con las diferencias de la recepción"`

### Task 7: Leer la condición de pago y el vencimiento

**Files:**
- Create: `packages/core/src/pagos/condicion.ts`
- Modify: `packages/core/src/firebase/esquema.ts`, `packages/core/src/firebase/proveedorFirebase.ts` (`INSTRUCCION`), `packages/core/src/normalizarDocumento.ts`, `packages/core/src/index.ts`
- Test: `packages/core/test/pagos/condicion.test.ts`, `packages/core/test/normalizarDocumento.test.ts`, `packages/core/test/proveedorFirebase.test.ts`

**Interfaces:**
- Produces: `plazoDesdeCondicion(texto: unknown): number | null`; `normalizarDocumento` agrega `plazoDias` y `fechaVencimiento` **solo cuando se pudieron interpretar** (si no, las claves no existen).

- [ ] **Step 1: Escribir las pruebas que fallan**

```ts
test.each([
  ["Contado", 0], ["Efectivo / Pago Electrónico", 0], ["Cuenta corriente 30 días", 30],
  ["CREDITO 60 DIAS", 60], ["30 dias", 30],
])("%s", (t, d) => expect(plazoDesdeCondicion(t)).toBe(d));
test.each(["Crédito", "30/60 días", "30 y 60 días", "400 días", "", null, 30])("no adivina %p", (t) => {
  expect(plazoDesdeCondicion(t)).toBeNull();
});
test("normaliza la condición y el vencimiento", () => {
  expect(normalizarDocumento({ condicionPago: "Cuenta corriente 30 días", fechaVencimiento: "06-Febrero-2026" }))
    .toMatchObject({ plazoDias: 30, fechaVencimiento: "2026-02-06" });
});
test("sin datos legibles no agrega las claves", () => {
  const d = normalizarDocumento({ condicionPago: "Crédito", fechaVencimiento: "pronto" });
  expect(d).not.toHaveProperty("plazoDias");
  expect(d).not.toHaveProperty("fechaVencimiento");
});
test("el esquema pide la condición y el vencimiento sin exigirlos", () => {
  expect(esquemaDocumento.properties).toHaveProperty("condicionPago");
  expect(esquemaDocumento.properties).toHaveProperty("fechaVencimiento");
  expect(esquemaDocumento.required).not.toContain("condicionPago");
  expect(esquemaDocumento.required).not.toContain("fechaVencimiento");
});
```

- [ ] **Step 2: Ver que fallan** — `npm test -w packages/core -- condicion normalizarDocumento proveedorFirebase` → FAIL.
- [ ] **Step 3: Implementar.** Sin tildes y en minúsculas: dos o más números → `null`; un número seguido de "dia(s)", entre 0 y 365 → ese número; sin números y con `contado` o `efectivo` → 0; lo demás `null`. En `INSTRUCCION`, antes de "Never invent values.", agregar: `If the document prints a payment condition (for example 'Contado' or '30 días') copy it into condicionPago, and if it prints a due date write it as YYYY-MM-DD in fechaVencimiento; leave both out when they are not printed.`
- [ ] **Step 4: Ver que pasan** — `npm test` y `npm run build -w apps/web`.
- [ ] **Step 5: Comparar la lectura real en la nube** con las mismas cinco imágenes del 24-nov (tres boletas y la factura Andina en dos tamaños), usando el script de la sesión y el token de depuración de scripts (`~/.config/facturin/appcheck-debug-token`, sin imprimirlo). No enviar otros documentos sin permiso del usuario. Línea base del 24-nov: 4 sin diferencias; Andina de 656 px con 6 dígitos mal. Esperado: no empeora, la Andina propone contado y las boletas no traen vencimiento inventado. Es una sola corrida por imagen: si empeora, repetir dos veces antes de decidir; si se confirma, revertir el cambio de `esquema.ts` e `INSTRUCCION` (diseño, sección 8) y avisar.
- [ ] **Step 6: Commit** — `git commit -m "La lectura propone el plazo y el vencimiento impresos en la factura"`

---

## Cierre

- [ ] `npm test` y `npm run build -w apps/web` en verde.
- [ ] Actualizar en la sección 10 de la guía qué quedó en `main`.
- [ ] Con las pantallas de Augusto integradas: recorrido completo de la sección 11 del diseño (faltante, mensaje, plazo a 60 días y pago con su aviso) y una pasada del usuario en su Chrome con lectura local.

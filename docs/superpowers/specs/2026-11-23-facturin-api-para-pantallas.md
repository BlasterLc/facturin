# Facturín — guía de la API para las pantallas

Para quien diseña y construye la interfaz. Las funciones de abajo **ya están implementadas** (con sus pruebas) según el [plan del proyecto base](../plans/2026-11-23-facturin-proyecto-base.md). Lo que todavía no existe son las pantallas ni el cableado que las une; los datos de ejemplo del final sirven para maquetar.

De dónde se importa cada pieza:

| Pieza | Import |
|---|---|
| `crearControladorFlujo`, `validarDocumento`, `exportarCsv`, `ErrorAlmacenamiento`, `ErrorLectura` y los tipos (`EstadoFlujo`, `DocumentoExtraido`, `RegistroDocumento`, `RepositorioDocumentos`...) | `@facturin/core` |
| `crearProveedorFirebase`, `activarIALocal`, `disponibilidadIALocal` | `@facturin/core/firebase` |
| `estadoIALocal` | `apps/web/src/lib/estadoIALocal.ts` |
| `crearRepositorioIndexedDB` (la implementación de `RepositorioDocumentos`) | `apps/web/src/data/repositorioIndexedDB.ts` |
| `inicializarFirebase` (devuelve el `AI` que recibe `crearProveedorFirebase`) | `apps/web/src/lib/firebase.ts` |

Contexto: [funcionamiento general y pantallas](2026-11-22-facturin-funcionamiento-general.md) y [contrato del núcleo](2026-11-22-facturin-core-contract.md).

## 1. Cómo se conectan las piezas

```
Pantallas (tuyas) ──► ControladorFlujo ──► núcleo (lee, normaliza, valida) ──► IA local o nube
        │                    │
        │                    └──► RepositorioDocumentos (historial en IndexedDB)
        └──► exportarCsv, estadoIALocal
```

Las pantallas solo conocen estas cinco cosas: `ControladorFlujo`, `RepositorioDocumentos`, `exportarCsv`, `estadoIALocal` y `validarDocumento`. No necesitan saber nada de Firebase, de Gemini ni de IndexedDB.

## 2. ControladorFlujo

Decide en qué fase está la lectura de un documento. La pantalla se limita a mostrar la fase actual.

```ts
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

type EstadoFlujo =
  | { fase: "inicio" }
  | { fase: "leyendo"; destino: "dispositivo" | "nube" }
  | { fase: "consentimiento"; motivo: MotivoEscalamiento }
  | { fase: "revision"; documento: DocumentoExtraido; validacion: Validacion;
      procedencia: "dispositivo" | "nube" | "manual"; lectura: "ok" | "revisar" | "manual" }
  | { fase: "manual" }
  | { fase: "error"; codigo: string; mensaje: string; reintentable: boolean }
  | { fase: "guardado"; id: string }

type MotivoEscalamiento =
  | { tipo: "sin-ia-local" }
  | { tipo: "lectura-no-cuadra"; validacion: Validacion; documento: DocumentoExtraido }
  | { tipo: "lectura-fallida" }
```

### Qué fase corresponde a qué pantalla

| Fase | Pantalla | Qué debe poder hacer el usuario |
|---|---|---|
| `inicio` | Inicio / Capturar o subir | Elegir una imagen; ver el estado de la IA local. |
| `leyendo` | Leyendo | Ver dónde se lee (`destino`: 🔒 dispositivo o ☁️ nube) y **cancelar** (`cancelar()`, vuelve a `inicio`). Empieza siempre con `destino: "dispositivo"` y pasa a `"nube"` solo después de que el usuario acepta enviar. |
| `consentimiento` | Diálogo de consentimiento | **Enviar a la nube** (`responderConsentimiento(true)`, pasa a `leyendo` con `destino: "nube"`) o **No enviar** (`responderConsentimiento(false)`: con `lectura-no-cuadra` se pasa a `revision` con lo leído en el dispositivo y `lectura: "revisar"`; con `sin-ia-local` o `lectura-fallida` se pasa a `manual`). Cerrar el diálogo con `cancelar()` vuelve a `inicio` sin enviar nada. El texto depende del `motivo`. |
| `revision` | Revisión y edición | Corregir los campos, aplicar sugerencias, **guardar** (`guardar(documento)`) o descartar (`reiniciar()`). Con `lectura: "manual"` (se llega con `iniciarManual()`) es el formulario vacío de la captura manual: documento vacío (`tipoDocumento: "factura"`, campos en `null`, listas vacías), `procedencia: "manual"` y una validación sin hallazgos. |
| `manual` | No se pudo leer | Se llega al responder **No enviar** cuando no hay IA local (`sin-ia-local`) o la lectura local falló (`lectura-fallida`). Ofrecer **ingresarlo a mano** (`iniciarManual()`, que lleva a `revision` con el formulario vacío) o volver (`reiniciar()`). |
| `error` | Error | Mostrar `mensaje` (siempre en español); si `reintentable`, ofrecer reintentar (`procesar(imagen)` otra vez con la misma imagen, que la pantalla debe conservar); siempre ofrecer volver (`reiniciar()`) o ingresarlo a mano (`iniciarManual()`). |
| `guardado` | Confirmación | Ir al historial o escanear otro documento. |

### Reglas del controlador

- `estado()` devuelve el mismo objeto mientras no haya cambios (sirve tal cual para `useSyncExternalStore`). `suscribirse` avisa en cada cambio de estado y devuelve la función para darse de baja; si un oyente lanza un error, los demás siguen recibiendo avisos.
- `procesar(imagen)` rechaza con `Error("Ya hay una lectura en curso.")` **solo** si la fase es `leyendo` o `consentimiento`. Desde cualquier otra fase (`inicio`, `revision`, `manual`, `error`, `guardado`) empieza una lectura nueva. La promesa se resuelve cuando la lectura llega a `revision`, `manual` o `error`, o cuando se cancela; **nunca rechaza** por un fallo de lectura (ese fallo es la fase `error`).
- `cancelar()` solo actúa en `leyendo` o `consentimiento`: vuelve a `inicio` y cualquier resultado que llegue tarde se descarta. Si el diálogo estaba abierto, cuenta como "No enviar": la imagen nunca sale a la nube. Si el usuario ya había aceptado y la lectura en la nube está en curso, se aborta el envío (lo que todavía no salió del equipo no sale) y el resultado, si llega, se descarta. En las demás fases no hace nada. `reiniciar()` vuelve a `inicio` desde cualquier fase (y también abandona una lectura en curso). `iniciarManual()` también abandona una lectura en curso.
- `responderConsentimiento(acepta)` sin un diálogo abierto no hace nada ni lanza.
- Fase `error`: `reintentable: true` cuando falló la lectura en la nube (`ErrorLectura`, p. ej. sin conexión), salvo que se haya alcanzado el límite de lecturas (respuesta 429): ahí llega `reintentable: false` y `mensaje` ya explica el límite; `reintentable: false` ante cualquier otro error inesperado, con un mensaje genérico en español.
- `guardar(documento)` solo funciona en la fase `revision`; en cualquier otra rechaza con `Error("No hay un documento para guardar.")` sin tocar el historial. Vuelve a validar el documento, marca `editadoPorUsuario` si difiere del que se mostró al entrar en la revisión (comparación campo a campo; en la captura manual, respecto del formulario vacío), lo guarda con la `procedencia` de la revisión, pasa a `guardado` con el `id` y devuelve el `RegistroDocumento`. Si el almacenamiento falla (`ErrorAlmacenamiento`), `guardar` rechaza con ese error y la fase **sigue en `revision`** con los mismos datos: la pantalla conserva lo que el usuario editó y puede mostrar el error y reintentar.
- Mientras un `guardar` de la misma revisión está pendiente, otro `guardar` devuelve **la misma promesa** (un solo registro en el historial, aunque haya doble clic); si esa promesa rechaza, el siguiente `guardar` vuelve a intentarlo. Aun así, **la pantalla debe deshabilitar el botón Guardar mientras `guardar` esté pendiente**: la protección del controlador es una red de seguridad, no la interfaz.

### Textos del diálogo de consentimiento

| `motivo.tipo` | Texto propuesto |
|---|---|
| `lectura-no-cuadra` | "La lectura local no cuadra. ¿Enviar a la nube para un análisis más preciso?" y debajo la lista de lo que no cuadra (`motivo.validacion.errores`). |
| `sin-ia-local` | "Este equipo no puede leer documentos sin enviarlos a la nube. ¿Enviar este documento a la nube para leerlo?" |
| `lectura-fallida` | "No se pudo leer el documento en este equipo. ¿Enviarlo a la nube para intentarlo?" |

El diálogo debe decir qué se envía (la imagen del documento) y a quién (Google, mediante Gemini). Ningún botón es el predeterminado por teclado.

### Uso desde React (esbozo)

```tsx
const estado = useSyncExternalStore(
  (avisar) => controlador.suscribirse(avisar),
  () => controlador.estado(),
)
switch (estado.fase) {
  case "leyendo": return <Leyendo destino={estado.destino} onCancelar={() => controlador.cancelar()} />
  case "consentimiento": return <DialogoNube motivo={estado.motivo} onResponder={(si) => controlador.responderConsentimiento(si)} />
  // ...
}
```

## 3. El documento y los hallazgos de la validación

```ts
interface DocumentoExtraido {
  tipoDocumento: "factura" | "boleta" | "otro"
  emisor: string | null
  rutEmisor: string | null          // "12345678-5", sin puntos
  receptor: string | null
  folio: string | null
  fecha: string | null              // ISO "2024-07-29"
  items: ItemDocumento[]
  neto: number | null               // pesos enteros
  exento: number | null
  depositoEnvases: number | null
  iva: number | null
  impuestosAdicionales: { nombre: string; monto: number }[]   // IABA, ILA...
  total: number | null
  categoria: "alimentacion" | "transporte" | "oficina" | "servicios" | "otro"
}

interface ItemDocumento {
  codigo: string | null
  descripcion: string
  cantidad: number | null
  precioUnitario: number | null
  subtotal: number | null
  descuento: number | null
  flete: number | null
  netoLinea: number | null
  impuestoEspecifico: number | null
}

interface Validacion {
  ok: boolean
  errores: Hallazgo[]
  advertencias: Hallazgo[]
  sugerencias: Sugerencia[]
}

interface Hallazgo { codigo: string; campo?: string; mensaje: string; esperado?: number; obtenido?: number }
interface Sugerencia { campo: "neto"; actual: number | null; sugerido: number; mensaje: string }
```

Cómo mostrarlos:
- **`errores`** en rojo, **`advertencias`** en naranja, **`sugerencias`** con botones Aplicar e Ignorar (la corrección nunca se aplica sola).
- Cada hallazgo trae `campo` (por ejemplo `"neto"`, `"iva"`, `"total"`, `"items[2].netoLinea"`) para marcar el campo exacto del formulario, y `mensaje` ya redactado en español.
- `ok: true` significa "la lectura cuadra", **no** "es correcta". La revisión del usuario es siempre obligatoria.
- Al editar un campo, vuelve a validar con `validarDocumento(documento)`; es una función pura y rápida:

```ts
validarDocumento(doc: DocumentoExtraido, opciones?: { hoy?: Date }): Validacion
```

Códigos que puede devolver (para textos y estilos): `CAMPO_OBLIGATORIO`, `FECHA_INVALIDA`, `RUT_INVALIDO`, `MONTO_NO_ENTERO`, `SIN_ITEMS`, `SUMA_ITEMS`, `IVA_NO_CUADRA`, `TOTAL_NO_CUADRA` (errores); `TIPO_INCOHERENTE`, `FOLIO_SOSPECHOSO`, `LINEA_NO_CUADRA`, `NETO_LINEA_NO_CUADRA` (advertencias).

## 4. Historial: RepositorioDocumentos

```ts
interface RegistroDocumento {
  id: string
  creadoEn: string                 // ISO 8601
  documento: DocumentoExtraido
  validacion: Validacion
  procedencia: "dispositivo" | "nube" | "manual"
  editadoPorUsuario: boolean
  imagen?: Blob                    // pendiente de decidir si se guarda
}

interface FiltroDocumentos { desde?: string; hasta?: string; emisor?: string; procedencia?: "dispositivo" | "nube" | "manual" }

interface RepositorioDocumentos {
  guardar(registro: Omit<RegistroDocumento, "id" | "creadoEn">): Promise<RegistroDocumento>
  obtener(id: string): Promise<RegistroDocumento | null>
  listar(filtro?: FiltroDocumentos): Promise<RegistroDocumento[]>     // más recientes primero
  actualizar(id: string, cambios: Partial<Pick<RegistroDocumento, "documento" | "validacion" | "editadoPorUsuario">>): Promise<RegistroDocumento>
  eliminar(id: string): Promise<void>
  contarPorProcedencia(): Promise<{ dispositivo: number; nube: number; manual: number }>
}
```

- El contador 🔒 / ☁️ del inicio y del historial sale de `contarPorProcedencia()`. Las entradas `manual` no llevan badge.
- Si el almacenamiento falla (ventana privada, disco lleno) las operaciones rechazan con un `ErrorAlmacenamiento` y un mensaje en español. La pantalla debe mostrarlo sin perder lo que el usuario estaba editando.

## 5. Exportar CSV

```ts
exportarCsv(registros: RegistroDocumento[], opciones?: { separador?: ";" | ","; conBom?: boolean }): string
```

Devuelve el texto del archivo (una fila por ítem, `;` por defecto, listo para Excel). La pantalla lo convierte en una descarga (`Blob` con tipo `text/csv;charset=utf-8` y nombre del archivo con la fecha).

## 6. Estado de la IA local

```ts
estadoIALocal(availability: string | undefined): {
  estado: "activa" | "falta-activar" | "descargando" | "no-disponible" | "no-soportado"
  texto: string
  puedeActivar: boolean
}

activarIALocal(onProgreso: (fraccion: number) => void): Promise<void>   // solo desde un clic
disponibilidadIALocal(): Promise<string | undefined>
```

`availability` es el valor de `LanguageModel.availability()` de Chrome (`available`, `downloadable`, `downloading`, `unavailable`) o `undefined` si la API no existe. Para obtenerlo usa `disponibilidadIALocal()`, que consulta con las mismas opciones de sesión que la lectura local. `activarIALocal` descarga el modelo y debe llamarse **dentro de un clic** del usuario.

## 7. Qué decides tú (diseño visual)

El núcleo no impone nada de esto, y es tuyo:
- Identidad visual: colores, tipografía y estilo del nombre y logo de Facturín.
- Disposición de las pantallas en celular y en escritorio. El celular es el caso principal.
- Cómo se ve cada badge (🔒 / ☁️), cada tipo de hallazgo y el diálogo de consentimiento.
- El idioma de los textos: propuesta en español, con los textos en un solo archivo por si hay que traducir al inglés.
- La guía de encuadre al capturar una foto (la prueba mostró que una foto lejana se lee mal).

Sin comentarios en HTML ni CSS.

## 8. Datos de ejemplo para maquetar

Valores inventados, sin datos reales.

**Factura con un error y una sugerencia** (el neto salió con un dígito mal leído):

```json
{
  "fase": "revision",
  "procedencia": "dispositivo",
  "lectura": "revisar",
  "documento": {
    "tipoDocumento": "factura",
    "emisor": "Distribuidora Ejemplo S.A.",
    "rutEmisor": "12345678-5",
    "receptor": "Minimarket Prueba SpA",
    "folio": "000123456",
    "fecha": "2024-07-29",
    "items": [
      { "codigo": "1001", "descripcion": "Bebida cola 350cc pack x6", "cantidad": 3, "precioUnitario": 3965, "subtotal": 11895, "descuento": 2807, "flete": 591, "netoLinea": 9679, "impuestoEspecifico": 1636 },
      { "codigo": "1002", "descripcion": "Bebida naranja 350cc pack x6", "cantidad": 1, "precioUnitario": 4214, "subtotal": 4214, "descuento": 995, "flete": 197, "netoLinea": 3416, "impuestoEspecifico": 322 },
      { "codigo": "1003", "descripcion": "Bebida lima 350cc pack x6", "cantidad": 1, "precioUnitario": 4214, "subtotal": 4214, "descuento": 905, "flete": 197, "netoLinea": 3416, "impuestoEspecifico": 322 }
    ],
    "neto": 16613,
    "exento": 0,
    "depositoEnvases": 0,
    "iva": 3137,
    "impuestosAdicionales": [{ "nombre": "IABA 10%", "monto": 1084 }],
    "total": 20732,
    "categoria": "alimentacion"
  },
  "validacion": {
    "ok": false,
    "errores": [
      { "codigo": "SUMA_ITEMS", "campo": "neto", "mensaje": "La suma de los ítems (16511) no coincide con el neto (16613).", "esperado": 16613, "obtenido": 16511 },
      { "codigo": "IVA_NO_CUADRA", "campo": "iva", "mensaje": "El IVA (3137) no es el 19% del neto (3156).", "esperado": 3156, "obtenido": 3137 },
      { "codigo": "TOTAL_NO_CUADRA", "campo": "total", "mensaje": "El total (20732) no coincide con neto + exento + envases + IVA + otros impuestos (20834).", "esperado": 20834, "obtenido": 20732 }
    ],
    "advertencias": [
      { "codigo": "NETO_LINEA_NO_CUADRA", "campo": "items[2].netoLinea", "mensaje": "Línea 3: subtotal − descuento + flete da 3506 y el neto de línea dice 3416.", "esperado": 3506, "obtenido": 3416 }
    ],
    "sugerencias": [
      { "campo": "neto", "actual": 16613, "sugerido": 16511, "mensaje": "El neto probablemente es 16511 (no 16613): coincide con la suma de las líneas, con el IVA y con el total." }
    ]
  }
}
```

**Boleta que cuadra:** `tipoDocumento: "boleta"`, `emisor: "Comercio Ejemplo"`, `rutEmisor: "12345678-5"`, `folio: "123456"`, `fecha: "2024-07-29"`, un ítem de 2 × 15000 = 30000, `iva: 4790`, `total: 30000`; `validacion.ok: true` y listas vacías; `procedencia: "dispositivo"`.

**Documento escalado a la nube:** el mismo de la factura, pero con `procedencia: "nube"` y `validacion.ok: true`.

**Diálogo de consentimiento por lectura que no cuadra** (el motivo trae además `documento`, lo que leyó el dispositivo, para mostrarlo en el diálogo; en el ejemplo se omite por extensión):

```json
{
  "fase": "consentimiento",
  "motivo": {
    "tipo": "lectura-no-cuadra",
    "validacion": {
      "ok": false,
      "errores": [
        { "codigo": "SUMA_ITEMS", "campo": "neto", "mensaje": "La suma de los ítems (16511) no coincide con el neto (16613)." },
        { "codigo": "IVA_NO_CUADRA", "campo": "iva", "mensaje": "El IVA (3137) no es el 19% del neto (3156)." }
      ],
      "advertencias": [],
      "sugerencias": []
    }
  }
}
```

**Estado del historial:** 7 documentos en total; contador `{ "dispositivo": 4, "nube": 2, "manual": 1 }`.

## 9. Análisis de costos, idioma y configuración remota

Todo lo de esta sección es código de `@facturin/core` (puro, sin IA) o módulos pequeños de `apps/web/src/lib`. Los números los calcula código; la IA solo lee.

### 9.1 Qué se muestra y cuándo

Después de **guardar** un registro (la revisión humana sigue siendo obligatoria):

```ts
const { repositorio, precios } = obtenerControlador();
const historial = await repositorio.listar();
const lista = await precios.listarPrecios();
const preciosVenta = Object.fromEntries(lista.map((p) => [p.clave, p.precioVenta]));
const config = configRemotaActual(); // umbralAlzaPct, margenObjetivoPct, modeloNube

const alertas = analizarCostos(registro.documento, historial, preciosVenta, {
  umbralAlzaPct: config.umbralAlzaPct,
  margenObjetivoPct: (await precios.obtenerMargenObjetivo()) ?? config.margenObjetivoPct,
});
const repetida = detectarRepetida(registro.documento, historial, { excluirId: registro.id });
```

| Función | Firma | Devuelve |
|---|---|---|
| `analizarCostos` | `(documento, historial, preciosVenta: Record<clave, number>, config?)` | `AlertaAlza[]`, de mayor a menor variación |
| `detectarRepetida` | `(documento, historial, { excluirId? })` | `Repetida \| null` (`regla`: `"mismo-folio"` o `"mismo-total-y-fecha"`) |
| `claveProducto` | `(rutEmisor, item)` | clave estable del producto, o `null` |
| `margenPct` / `sugerirPrecioVenta` | `(costo, precioVentaConIva)` / `(costo, margenObjetivoPct)` | porcentaje con 1 decimal / precio redondeado hacia arriba a múltiplos de $10 |

`AlertaAlza`: `clave`, `descripcion`, `costoAnterior`, `costoNuevo`, `diferencia` (pesos), `variacionPct`, `documentoAnteriorId` y `margen` (`null` si no hay precio de venta; si hay: `precioVenta`, `margenAntes`, `margenAhora`, `precioSugerido`, que es `null` cuando el margen ya alcanza el objetivo).

Reglas que la pantalla debe respetar:
- El **costo** incluye el impuesto específico (IABA, ILA). El **precio de venta** se ingresa **con IVA**.
- Solo se compara contra facturas anteriores del mismo emisor **sin errores de validación**; con datos incompletos no hay alerta (no se muestra "sin datos").
- La app **sugiere**, nunca aplica un precio.
- Una factura repetida es un **aviso**, no bloquea guardar.
- Tono: pesos y acciones ("subió $80, vendiendo a $1.690 recuperas tu margen"). Si la pantalla parece un dashboard, falla.

### 9.2 Libro de precios (`RepositorioPrecios`)

```ts
guardarPrecio(clave, precioVenta): Promise<PrecioVenta>   // entero > 0, con IVA; rechaza si no
obtenerPrecio(clave): Promise<PrecioVenta | null>
listarPrecios(): Promise<PrecioVenta[]>
obtenerMargenObjetivo(): Promise<number | null>           // null = nunca fijado
fijarMargenObjetivo(pct): Promise<void>                   // 0 a 95; rechaza si no
```

La clave sale de `claveProducto(rutEmisor, item)`. Flujo sugerido: al tocar una alza sin margen, preguntar "¿a cuánto lo vendes?" una vez y llamar a `guardarPrecio`. Todo queda en el equipo (IndexedDB, almacenes `precios` y `ajustes`).

### 9.3 Textos y idioma

- **Los textos al usuario salen de `mensajeDe`, no de `Hallazgo.mensaje`** (que sigue en español solo por compatibilidad): `mensajeDe(hallazgo, idioma)`, con `hallazgo = { codigo, datos? }`. Cada `Hallazgo` de la validación ya trae `datos`.
- Para las sugerencias de neto: `mensajeDe({ codigo: "SUGERENCIA_NETO", datos: { sugerido, actual } }, idioma)`.
- Para las alertas: `ALZA_COSTO` con `datos: { descripcion, diferencia, variacionPct, costoAnterior, costoNuevo }`; para la repetida, `FACTURA_REPETIDA` con `datos: { folio, fecha }` (pasar texto, no `null`).
- Idioma: `obtenerIdioma()` (por defecto `"en"`) y `fijarIdioma("es" | "en")` en `apps/web/src/lib/idioma.ts`; la preferencia queda en `localStorage`. Los textos propios de cada pantalla deben vivir en un solo módulo por idioma; el catálogo del núcleo cubre solo validación, alertas y sugerencias.

### 9.4 Configuración remota

`cargarConfigRemota()` (en `apps/web/src/lib/configRemota.ts`) carga una sola vez y nunca rechaza: sin conexión o pasados 3 s usa los valores por defecto. Llámala al abrir la app (no bloquees la pantalla esperándola). `configRemotaActual()` es síncrona. Parámetros en Firebase: `umbral_alza_pct` (3), `margen_objetivo_pct` (25) y `modelo_nube`. El modelo de la nube se lee en cada lectura, así que un cambio aplica sin recrear el controlador. Remote Config no recibe datos del usuario.

### 9.5 Boceto de la tarjeta de alza

Los datos son inventados, solo para maquetar:

```
┌─────────────────────────────────────────┐
│ ⚠ 3 productos subieron desde la última  │
│   factura de este proveedor             │
│                                         │
│ Coca-Cola 1,5 L    $980 → $1.060  +8 %  │
│   Vendes a $1.490 · margen 22 % → 15 %  │
│   [Sugerir $1.690]  [Ignorar]           │
│                                         │
│ Leche entera 1 L   $790 → $830    +5 %  │
│   ¿A cuánto la vendes?  [ $ ____ ]      │
├─────────────────────────────────────────┤
│ ⚠ Parece repetida: igual a la factura   │
│   48213 del 12 de noviembre             │
└─────────────────────────────────────────┘
```

## 10. Recepción y pagos

Contexto: [diseño de recepción y pagos](2026-11-25-facturin-recepcion-y-pagos-design.md) y su [mockup](2026-11-25-facturin-recepcion-y-pagos-mockup.html). El front es de Augusto; el núcleo, el almacenamiento y la lectura se construyen con el [plan del núcleo](../plans/2026-11-25-facturin-recepcion-y-pagos-nucleo.md).

**Qué está en `main` hoy (25-nov):** las siete tareas. Todo lo de esta sección se puede importar y usar. La lectura de la condición de pago no siempre viene (en la prueba, la misma factura la trajo a 768 px de ancho y no a 656 px), así que la pantalla debe funcionar sin sugerencia.

Facturas repetidas en Pagos: las que comparten RUT y folio (sin contar ceros a la izquierda) son copias. Cuenta una pagada antes que una con plazo, y esta antes que una sin plazo (entre iguales, la primera guardada); las demás llegan con `repetida: true`, fuera de las sumas. Así, marcar pagada cualquiera de las copias salda la deuda.

Vencimiento impreso: cuando `sugerirPago` devuelve `origen: "factura"`, preselecciona esa fecha. Su `plazoDias` sale de la diferencia con la emisión (puede ser, por ejemplo, 42, que va en "otro" y no se recuerda) y es `null` sin fecha de emisión. "Contado" y "Ya la pagué" solo corresponden con `plazoDias === 0`. Un vencimiento anterior a la emisión o a más de 365 días se ignora.

### 10.1 Tipos (tarea 1)

```ts
type MotivoDiferencia = "falta" | "danado"
interface Diferencia {
  indice: number; descripcion: string; facturado: number | null; recibido: number
  motivo: MotivoDiferencia; montoAproximado: number | null
}
interface Recepcion { revisadaEn: string; diferencias: Diferencia[] }
interface Pago { plazoDias: number | null; vencimiento: string; pagadoEn: string | null }

// RegistroDocumento suma:     recepcion?: Recepcion;  pago?: Pago
// DocumentoExtraido suma:     plazoDias?: number | null;  fechaVencimiento?: string | null
```

Sin `recepcion`, una factura está **por recibir**; con `diferencias: []`, **recibida**; con elementos, **con faltantes**. `revisadaEn` y `pagadoEn` son `new Date().toISOString()`.

### 10.2 Funciones por pantalla

| Pantalla | Función | Tarea |
|---|---|---|
| Antes de firmar | `crearDiferencia(items, indice, recibido, motivo): Diferencia \| null` | 1 |
| Antes de firmar | `montoFaltante(item, recibido): number \| null` (para mostrar el monto mientras se cuenta) | 1 |
| Antes de firmar | `detectarRepetida(...)` (sección 9) | ya existe |
| Antes de firmar, Pagos | `repositorio.actualizar(id, { recepcion?, pago? })` | 2 |
| Pago y precios | `sugerirPago(documento, plazoRecordado): { origen: "factura" \| "condicion" \| "proveedor" \| "ninguno"; plazoDias: number \| null; vencimiento: string \| null }` | 3 |
| Pago y precios | `calcularVencimiento(fecha, plazoDias): string \| null` | 3 |
| Pagos, avisos | `fechaLocal(new Date()): string` (la fecha de hoy del equipo; sirve también para "Guardado") | 3 |
| Pago y precios | `obtenerPlazos().obtenerPlazo(rutEmisor)` y `.guardarPlazo(rutEmisor, dias)` en `lib/controlador.ts` | 4 |
| Pago y precios | `obtenerPrecios()` en `lib/controlador.ts` (libro de precios sin Firebase) | 4 |
| Pagos, avisos | `resumenPagos(registros, hoy): ResumenPagos` | 5 |
| Mensaje | `mensajeProveedor(documento, recepcion, idioma): string` (`""` sin diferencias) | 6 |

```ts
interface PagoListado { registro: RegistroDocumento; repetida: boolean }
interface ResumenPagos {
  vencidas: PagoListado[]; proximas: PagoListado[]; posteriores: PagoListado[]
  sinPlazo: PagoListado[]; pagadas: PagoListado[]
  totalPorPagar: number; totalVencido: number; totalProximas: number
}
```

### 10.3 Reglas que las pantallas deben respetar

- `crearDiferencia` devuelve `null` si la línea llegó completa, y **lanza** `RangeError` si `recibido` es negativo, mayor que lo facturado o no es un número: la pantalla limita la entrada.
- Línea sin cantidad: solo "llegó" (no se llama) o "no llegó" (`recibido: 0`). Factura sin ítems: solo "Llegó todo" y "Revisar después".
- "Llegó todo" guarda `{ revisadaEn, diferencias: [] }`. "Revisar después" no guarda nada.
- El monto faltante se muestra como **aproximado** y no cambia el total de la factura.
- Con diferencias: "Anótalo en la factura antes de firmar". Quien ya firmó puede continuar.
- Si después se editan los ítems, la recepción no se recalcula; se puede volver a contar.
- Lo que devuelve `sugerirPago` es una preselección que la persona confirma. Opciones: contado, 30, 60 u otro (fecha). Con `vencimiento: null`, se pide la fecha. Solo contado, 30 y 60 se recuerdan con `guardarPlazo`. Contado muestra "Ya la pagué", marcado: entonces `pagadoEn` es ahora. Salir sin confirmar deja la factura sin `pago`.
- Boletas y "otro" no pasan por recepción ni aparecen en Pagos.
- "Marcar pagada" guarda `pago` con `pagadoEn`; deshacer guarda el mismo `pago` con `pagadoEn: null`.
- Junto a un pago con diferencias: pedir la nota de crédito antes de pagar el total.
- En el mensaje al proveedor: advertir que no reemplaza el reclamo formal, que tiene 8 días corridos desde que el SII recibe la factura. No calcular la fecha límite. "Compartir" si el navegador lo permite; "Copiar" siempre.
- El texto no afirma el efecto legal de la firma.
- Si el almacenamiento falla, la pantalla conserva lo marcado y permite reintentar.

### 10.4 Qué falta en el front, en orden

**La lógica ya está conectada: cada pantalla usa un hook de la [sección 11](#11-hooks-listos-para-las-pantallas) y solo dibuja.**

Si hay que recortar, se quita desde el final.

Estado al 26-nov (rama `pantallas-recepcion-pagos`, commits f767b81..HEAD): los siete puntos están **implementados en código, sin verificar en navegador**. Ninguno está aceptado todavía; el recorrido manual en 390 y 1280 px está pendiente.

1. **Resultado al guardar:** implementado, sin verificar en navegador. Incluye factura repetida y alzas con margen y precio sugerido (sección 9; diseño 7.5), y llama a `cargarConfigRemota()` al abrir la app.
2. **Antes de firmar y Falta algo:** implementado, sin verificar en navegador. Conteo, faltantes o daños, "Llegó todo", "Revisar después" y acceso a "Falta algo" (diseño 7.1 y pantallas 1 y 2 del mockup).
3. **Pago y precios:** implementado, sin verificar en navegador (diseño 7.4, pantalla 4).
4. **Pestaña Pagos** (`/pagos`, tercera en la navegación): implementada, sin verificar en navegador (diseño 7.6, pantalla 5 y vista de escritorio).
5. **Historial, Detalle e Inicio:** marcas de recepción, acciones para contar o cambiar el plazo, avisos y exportación a Excel; implementado, sin verificar en navegador (diseño, sección 5).
6. **Mensaje al proveedor:** implementado, sin verificar en navegador (diseño 7.3, pantalla 3).
7. **Idioma:** implementado, sin verificar en navegador. Selector Español / English en la navegación, y textos de las pantallas existentes en ambos idiomas (sección 9.3). El video va en inglés.

Fallos vistos el 24-nov, corregidos en código y sin verificar en navegador:
- La revisión desborda a lo ancho en escritorio (1280 px). Se corrigió solo con clases de disposición (cuadrículas con `minmax(0, 1fr)` y `min-w-0`); no se midió en navegador.
- El detalle no mostraba el flete ni el impuesto específico. Ahora aparecen en "Montos", con su base cuando se puede derivar.
- El detalle decía que neto más IVA da el total aunque hubiera impuestos adicionales. El texto de cuadre ahora menciona el impuesto específico cuando existe.
- "Guardado" mostraba la fecha en UTC. Ahora usa la fecha local (`fechaLocal(new Date(registro.creadoEn))`) y la hora en el idioma activo.

### 10.5 Casos que la pantalla debe cubrir

- En facturas repetidas, las diferencias de la recepción pueden estar en una copia y el pago en otra: Pagos las muestra igual.
- Una factura sin total suma 0 en Pagos: márcala como "sin total".
- No ofrezcas contar una línea con cantidad negativa: `crearDiferencia` lanza error.
- Corregir la fecha de emisión no recalcula `pago.vencimiento`: ofrece revisar el plazo.
- Un pago guardado se puede reemplazar, pero no borrar.

## 11. Hooks listos para las pantallas

Viven en `apps/web/src/features/app/hooks/` (la lógica, con pruebas, en `../logica/`). Las secciones 9 y 10 explican las reglas; los hooks ya llaman a las funciones y guardan, así que la pantalla no necesita importar repositorios ni cálculos.

### 11.1 Lo común

`useResultadoGuardado`, `useRecepcion`, `usePago` y `usePagos` entregan:

| Campo | Significado | Qué mostrar |
|---|---|---|
| `cargando` | Leyendo el historial | `t.comun.cargando` |
| `noEncontrado` | No hay un documento con ese id (no en `usePagos`) | `t.comun.noEncontrado` |
| `falloCargar` y `recargar()` | No se pudo leer | `t.comun.errorCargar` y botón de reintento |
| `guardando` | Hay un guardado en curso; las llamadas repetidas se ignoran | Botón desactivado |
| `falloGuardar` | El último guardado falló; lo marcado se conserva | `t.comun.errorGuardar` |

Las acciones que guardan devuelven `Promise<boolean>` (`true` si quedó guardado) y no lanzan. Los hooks con `id` aceptan `null` mientras no haya documento.

### 11.2 Textos e idioma

```tsx
const { t, idioma, cambiar } = useTextos();
<h1>{t.pagos.titulo}</h1>
<button onClick={() => cambiar(idioma === "en" ? "es" : "en")}>{idioma === "en" ? "ES" : "EN"}</button>
```

Inglés es el idioma por defecto. Los textos están en `features/app/idiomas/es.ts` y `en.ts`; si falta una clave en inglés, no compila. Ahí van también los textos de las pantallas actuales cuando se traduzcan. Los hallazgos de validación y las alertas salen de `mensajeDe(hallazgo, idioma)` (sección 9.3).

### 11.3 Resultado al guardar

El id es el de la fase `guardado` (`estado.id`).

```tsx
const { resultado, guardarPrecio } = useResultadoGuardado(id);
resultado?.repetida;                     // Repetida | null
resultado?.alertas.map((a) => a.margen); // null: preguntar el precio de venta
await guardarPrecio(alerta.clave, 1690); // entero, con IVA; recalcula los márgenes
```

"Ignorar" es estado de la pantalla. Boceto en la sección 9.5.

### 11.4 Antes de firmar

```tsx
const r = useRecepcion(id);
r.aplica;                      // false en boletas y "otro": no mostrar la recepción
r.lineas;                      // l.contable false: no ofrecer contar
r.marcar(l.indice, 8, "falta"); // cuánto llegó bien; se ajusta al rango
                                // sin cantidad (l.sinCantidad): 0 no llegó, 1 llegó
r.totalAproximado;             // y l.montoAproximado por línea
await r.llegoTodo();           // o await r.guardar()
r.mensaje;                     // "" sin diferencias; sigue el idioma
r.repetida;                    // aviso
```

"Revisar después" no llama a nada. Compartir y copiar el mensaje son de la pantalla (reglas en 10.3). Una factura sin ítems solo ofrece "Llegó todo" y "Revisar después".

### 11.5 Pago

```tsx
const p = usePago(id);
p.aplica;                      // false en boletas y "otro"
p.opcion;                      // 0 | 30 | 60 | "otro" | null, ya preseleccionada
p.sugerencia?.origen;          // "factura" | "condicion" | "proveedor" | "ninguno"
p.elegir(30);
p.resuelto?.vencimiento;       // fecha resultante
p.resuelto?.pideFecha;         // campo de fecha: p.fecha y p.cambiarFecha
p.resuelto?.ofreceYaPagada;    // casilla: p.yaPagada y p.cambiarYaPagada
await p.confirmar();           // habilitar solo si p.puedeConfirmar
```

Los precios de venta se guardan con `useResultadoGuardado().guardarPrecio`.

### 11.6 Pagos

```tsx
const { pagos, marcarPagada, deshacer } = usePagos();
pagos?.vencidas;               // también proximas, posteriores, sinPlazo, pagadas
pagos?.totalPorPagar;          // y totalVencido, totalProximas
// cada fila: fila.registro, fila.repetida (copia: no suma),
// fila.sinTotal y fila.diferencias (pedir nota de crédito antes de pagar)
await marcarPagada(fila.registro.id);
```

### 11.7 Excel

```tsx
const { exportar, generando, fallo } = useExportarExcel();
await exportar(visibles);                                   // historial
await exportar([registro], `facturin-${registro.documento.folio ?? registro.id.slice(0, 8)}`);
```

Excel es el botón principal y CSV el secundario; si `fallo`, mostrar `t.excel.error`.

El archivo sale en el idioma elegido (en inglés, las fechas van como `aaaa-mm-dd`). El CSV no se traduce.

### 11.8 Errores de la lectura

La fase `error` trae `codigo`: mostrar `mensajeDe(estado, idioma)` en lugar de `estado.mensaje`, que sigue en español por compatibilidad.

Siguen solo en español los avisos de activación de la IA local (`useIALocal().error`) y los errores de almacenamiento.

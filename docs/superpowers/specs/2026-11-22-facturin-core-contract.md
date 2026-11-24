# Facturín — contrato del núcleo (`packages/core`)

Propuesta para el system design, versión 2. Todo lo marcado como **propuesta** está abierto a cambio. Complementa [2026-11-22-facturin-design.md](2026-11-22-facturin-design.md).

**Cambios de la v2 (tras probar Nano con una factura real de un proveedor de bebidas):**
- `comercio` pasa a `emisor`, porque Nano confundió al cliente con el proveedor y al integrador le importa quién vende.
- Los impuestos adicionales pasan a ser una lista (por ejemplo IABA 10% e IABA 18%), no un solo número.
- Cada ítem suma descuento, flete, neto de línea e impuesto específico, porque el neto de la factura sale de los netos de línea y no de los subtotales.
- Se agrega una capa de normalización (fecha, RUT, montos) y una regla de montos enteros.
- Se agrega la hipótesis de lectura por zonas.

## 1. Principio

El núcleo es TypeScript puro: sin React, sin Next, sin acceso al DOM y sin dependencia directa de Firebase. Recibe una imagen y devuelve un documento validado, con la indicación de dónde se procesó. Un sistema externo lo llama como un OCR. El núcleo no sabe nada de otros productos.

Tres capas, de adentro hacia afuera:

| Capa | Contenido | Depende de |
|---|---|---|
| **Dominio** | Tipos, schema JSON, normalización, validación determinista, RUT | Nada |
| **Orquestación** | `leerDocumento`: política híbrida y consentimiento | Un `ProveedorIA` (interfaz) |
| **Adaptador Firebase** | Implementa `ProveedorIA` con `firebase/ai` | Firebase JS SDK 12.5.0+ |

El adaptador va en un punto de entrada aparte (`@facturin/core/firebase`) para que el dominio y la validación se puedan usar y probar sin Firebase.

## 2. Tipos del dominio (propuesta)

Montos en **pesos chilenos enteros**, sin decimales. Fechas en formato ISO `YYYY-MM-DD`. Nombres en camelCase (el documento de diseño usaba snake_case; si se adopta esto, hay que actualizar aquel schema).

```ts
type TipoDocumento = "factura" | "boleta" | "otro";
type Categoria = "alimentacion" | "transporte" | "oficina" | "servicios" | "otro";

interface ItemDocumento {
  codigo: string | null;
  descripcion: string;
  cantidad: number | null;
  precioUnitario: number | null;
  subtotal: number | null;
  descuento: number | null;
  flete: number | null;
  netoLinea: number | null;
  impuestoEspecifico: number | null;
}

interface ImpuestoAdicional {
  nombre: string;
  monto: number;
}

interface DocumentoExtraido {
  tipoDocumento: TipoDocumento;
  emisor: string | null;
  rutEmisor: string | null;
  receptor: string | null;
  folio: string | null;
  fecha: string | null;
  items: ItemDocumento[];
  neto: number | null;
  exento: number | null;
  depositoEnvases: number | null;
  iva: number | null;
  impuestosAdicionales: ImpuestoAdicional[];
  total: number | null;
  categoria: Categoria;
}
```

En una boleta, la mayoría de los campos tributarios vienen vacíos. El ítem de una boleta usa solo `descripcion`, `cantidad`, `precioUnitario` y `subtotal`.

## 3. Normalización y validación

### 3.1 Normalización (código, sin IA)

Se aplica a lo que devuelve el modelo, antes de validar:

- **Fecha:** `29-07-2024` o `29/07/2024` pasan a `2024-07-29`. Si no se puede interpretar, queda `null`.
- **RUT:** se extrae el patrón `número-dígito` y se descarta el texto que lo acompaña (por ejemplo, `R.U.T.: 12.345.678-5` pasa a `12345678-5`).
- **Montos:** un texto como `$ 3.965` pasa a `3965`. El punto es separador de miles en Chile.
- Un monto que llega como decimal (por ejemplo `3.965` leído como número) **no se corrige a ciegas**: se marca con `MONTO_NO_ENTERO`.

### 3.2 Validación

Función pura, sin IA y sin red:

```ts
function normalizarDocumento(crudo: unknown): DocumentoExtraido;
function validarDocumento(doc: DocumentoExtraido, opciones?: { hoy?: Date }): Validacion;

interface Validacion {
  ok: boolean;
  errores: Hallazgo[];
  advertencias: Hallazgo[];
}

interface Hallazgo {
  codigo: string;
  campo?: string;
  mensaje: string;
  esperado?: number;
  obtenido?: number;
}
```

Los **errores** disparan el escalamiento a la nube. Las **advertencias** solo se muestran al usuario.

| Código | Regla | Tipo |
|---|---|---|
| `CAMPO_OBLIGATORIO` | `total` > 0 y `tipoDocumento` presentes. En factura también `rutEmisor`, `folio`, `neto`, `iva`. | error |
| `FECHA_INVALIDA` | Fecha ISO válida, no futura, no anterior a 2000. | error |
| `RUT_INVALIDO` | Dígito verificador del RUT (módulo 11) correcto. | error |
| `MONTO_NO_ENTERO` | Todo monto debe ser un entero. | error |
| `SIN_ITEMS` | Una factura sin líneas de detalle. | error |
| `SUMA_ITEMS` | Suma de `netoLinea` de los ítems ≈ `neto` (factura). Si algún ítem no trae `netoLinea`, se usa `subtotal`. En boleta se compara con `total`. Tolerancia provisional: máx(1, nº de ítems) pesos. | error |
| `IVA_NO_CUADRA` | Factura: `iva` ≈ `round(neto × 0,19)`, tolerancia ±1. | error |
| `IVA_NO_CUADRA` (boleta) | Boleta con IVA informado: `iva` ≈ `round(total × 19 / 119)`, tolerancia ±1. | error |
| `TOTAL_NO_CUADRA` | Factura: `total` ≈ `neto + exento + depositoEnvases + iva + Σ impuestosAdicionales`, tolerancia ±1. | error |
| `TIPO_INCOHERENTE` | El documento trae neto e IVA pero `tipoDocumento` no es `factura`. En ese caso se aplican igualmente las reglas de factura, para que una clasificación errónea del modelo no se salte las validaciones. | advertencia |
| `FOLIO_SOSPECHOSO` | El folio está formado solo por ceros. | advertencia |
| `LINEA_NO_CUADRA` | `cantidad × precioUnitario` ≈ `subtotal`, tolerancia 1 peso. | advertencia |
| `NETO_LINEA_NO_CUADRA` | `subtotal − descuento + flete` ≈ `netoLinea`, tolerancia 1 peso. | advertencia |

Las tolerancias son una **estimación inicial**. Hay que afinarlas con las 15–20 facturas reales del viernes.

### 3.3 Caso real que motivó los cambios

Una factura de un proveedor de bebidas, de seis líneas, cuyos números cuadran así:

- Suma de subtotales de línea: 31.009.
- Suma de netos de línea (después de descuento y flete): **25.613**, que es el neto de la factura.
- Impuestos específicos por línea, que suman 3.466, igual a IABA 10% (1.084) más IABA 18% (2.382) del pie.
- IVA: 4.866, que es el 19% de 25.613.
- Total: **33.945** = 25.613 + 4.866 + 3.466.

Con la regla simple "neto × 1,19" esta factura no habría cuadrado. Y comparar la suma de subtotales con el neto tampoco: hacen falta los netos de línea.

Lo que Nano leyó, con la misma factura: confundió al cliente con el emisor, perdió dos productos, repitió líneas, leyó el separador de miles como decimal y dio como total solo neto + IVA (30.479). La validación lo habría detectado por `SUMA_ITEMS`, `LINEA_NO_CUADRA` y `MONTO_NO_ENTERO`. Un error que **sí** habría pasado: cambiar el nombre de un producto por otro del mismo precio, porque los números seguirían cuadrando.

## 4. Orquestación híbrida

```ts
interface ProveedorIA {
  disponibleLocal(): Promise<boolean>;
  // `signal` es opcional: si llega abortada, el proveedor no envía la imagen;
  // si se aborta durante el envío, lo corta.
  extraer(imagen: Blob, destino: "dispositivo" | "nube", opciones?: { signal?: AbortSignal }): Promise<unknown>;
}

interface OpcionesLectura {
  proveedor: ProveedorIA;
  pedirConsentimientoNube(motivo: MotivoEscalamiento): Promise<boolean>;
  hoy?: Date;
  signal?: AbortSignal; // se entrega tal cual a `proveedor.extraer`
}

type MotivoEscalamiento =
  | { tipo: "sin-ia-local" }
  | { tipo: "lectura-no-cuadra"; validacion: Validacion; documento: DocumentoExtraido }
  | { tipo: "lectura-fallida" };

type ResultadoLectura =
  | { estado: "ok"; documento: DocumentoExtraido; validacion: Validacion; procedencia: Procedencia }
  | { estado: "revisar"; documento: DocumentoExtraido; validacion: Validacion; procedencia: Procedencia }
  | { estado: "cancelado" };

type Procedencia = "dispositivo" | "nube";

function leerDocumento(imagen: Blob, opciones: OpcionesLectura): Promise<ResultadoLectura>;

// Se lanza (la promesa se rechaza) solo cuando falla la extracción en la nube,
// para que la interfaz ofrezca reintentar. El error original queda en `cause`.
class ErrorLectura extends Error {}
```

Flujo:
1. Si hay IA local: extrae en el dispositivo, normaliza y valida. Si `ok`, devuelve con procedencia `dispositivo`.
2. Si la validación falla, llama a `pedirConsentimientoNube({ tipo: "lectura-no-cuadra", ... })`. Si el usuario acepta, extrae en la nube y valida.
3. Si la extracción local lanza un error, llama a `pedirConsentimientoNube({ tipo: "lectura-fallida" })`. Si el usuario acepta, extrae en la nube; si no, devuelve `cancelado` (no hay documento que revisar y la app ofrece captura manual). Solo cuenta el error de la extracción: si lo que lanza es la normalización o la validación del resultado local (un error del propio código), `leerDocumento` rechaza con ese error tal cual, sin pedir consentimiento ni ir a la nube.
4. Si no hay IA local, llama a `pedirConsentimientoNube({ tipo: "sin-ia-local" })`. Si el usuario no acepta, devuelve `cancelado` y la app ofrece captura manual.
5. Si tras la nube la validación sigue fallando, o el usuario rechazó escalar, devuelve `revisar`: el documento con sus errores para corregir en el formulario.

Un callback de consentimiento que lanza, rechaza o devuelve algo distinto de `true` cuenta como "no". Si lo que devuelve la extracción local no es un objeto, se trata como `{}`: no valida y sigue el camino de `lectura-no-cuadra`.

**El núcleo nunca llama a la nube sin que `pedirConsentimientoNube` devuelva `true`.** Eso lo prueban los tests.

`ok` significa "la lectura cuadra", no "la lectura es correcta". La interfaz debe decirlo así, y el formulario de revisión sigue siendo obligatorio.

### 4.1 Lectura por zonas (hipótesis, sin confirmar)

La prueba con una factura real mostró que Nano falla con tablas densas de muchas columnas. Una hipótesis a probar: en vez de leer la imagen completa, recortar y leer por separado la cabecera, la tabla de ítems (en franjas) y el cuadro de totales. El `ProveedorIA.extraer` podría recibir la zona a leer. Se está probando en `spikes/nano-check`; no se adopta en el contrato hasta tener resultados.

## 5. Adaptador Firebase: decisión importante

El brief fija `InferenceMode.PREFER_ON_DEVICE`. La documentación de Firebase AI Logic describe ese modo así: usa el modelo local si está disponible y **si no, cae a la nube por sí solo**. Eso rompe la promesa de consentimiento: un documento podría ir a la nube sin que el usuario lo autorice.

**Propuesta:** en el adaptador, usar `ONLY_ON_DEVICE` para el intento local y `ONLY_IN_CLOUD` solo tras el consentimiento. Sigue siendo el SDK de inferencia híbrida de Firebase AI Logic, con los modos visibles en el código, y el comportamiento queda bajo nuestro control. Hay que confirmar en la documentación actual que ambos modos existen para la versión del SDK que usemos.

Además, `initializeDeviceModel()` debe llamarse tras una interacción del usuario (botón "Activar IA local"), no desde el núcleo.

## 6. Cómo lo usa un sistema externo

```ts
import { leerDocumento } from "@facturin/core";
import { crearProveedorFirebase } from "@facturin/core/firebase";

const resultado = await leerDocumento(foto, {
  proveedor: crearProveedorFirebase(ai),
  pedirConsentimientoNube: (motivo) => mostrarDialogo(motivo),
});
```

El integrador mapea `DocumentoExtraido` a su propio modelo de datos, del lado del integrador. El núcleo no conoce sus tablas.

## 7. Preguntas abiertas

1. **Más facturas reales.** Falta ver si otros proveedores (lácteos, abarrotes, panadería) traen otros impuestos, descuentos globales o retenciones. Y si el IVA siempre se calcula solo sobre el neto, como en el caso de arriba.
2. **Tolerancias.** Las de la sección 3 son provisionales.
3. **Idioma del prompt.** Si Nano rinde mejor con el prompt en inglés y salida en español, o al revés.
4. **Calidad de imagen.** Una foto lejana de celular se leyó todo mal. Hay que decidir qué hace la app antes de leer: guía de encuadre, aviso de baja resolución, recorte y contraste.
5. **Modos del SDK.** Confirmar `ONLY_ON_DEVICE` y `ONLY_IN_CLOUD` en la versión que se instale.
6. **Entradas no soportadas.** Qué hace el núcleo con PDF o imágenes grandes (el on-device solo admite JPEG/PNG).
7. **Qué se envía a la nube.** Si se escala, ¿se manda la imagen completa o solo las zonas que fallaron? Afecta la promesa de privacidad.

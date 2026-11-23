# Facturín — funcionamiento general y pantallas

Guía para diseñar y construir la interfaz. Complementa el [diseño](2026-11-22-facturin-design.md) y el [contrato del núcleo](2026-11-22-facturin-core-contract.md). Lo marcado como **propuesta** está abierto a cambio.

## 1. Qué es, en una frase

Una web (PWA instalable) que lee facturas y boletas desde una foto. Si el equipo tiene IA local (Gemini Nano en Chrome de escritorio), la lectura ocurre en el dispositivo y el documento no sale de él. Si no, o si la lectura no cuadra, la app **pregunta** antes de usar la nube y siempre muestra dónde se procesó cada documento.

Público: pymes y minimarkets de Chile. Caso típico: el dueño recibe una factura de un proveedor y la fotografía con el celular. En el celular la lectura va a la nube con consentimiento; en un PC con Chrome compatible puede ser local.

## 2. Qué decide el núcleo y qué decide la interfaz

El núcleo (`packages/core`) lee, normaliza y valida. La interfaz muestra el resultado, pide el consentimiento y deja corregir. La interfaz **no** valida números ni decide cuándo ir a la nube.

Las pantallas **no llaman al núcleo directamente**: hablan con un controlador del flujo (`ControladorFlujo`) que les dice en qué fase está la lectura (inicio, leyendo, consentimiento, revisión, manual, error, guardado). Las firmas exactas y los datos de ejemplo para maquetar están en la [guía de la API para las pantallas](2026-11-23-facturin-api-para-pantallas.md).

Por debajo, el núcleo devuelve uno de tres estados de lectura:

| Estado | Significa | Qué muestra la interfaz |
|---|---|---|
| `ok` | La lectura cuadra con las reglas. | Pantalla de revisión, con el badge de procedencia y sin errores. |
| `revisar` | No cuadra (o el usuario rechazó la nube). | Pantalla de revisión con los hallazgos marcados en los campos. |
| `cancelado` | No había IA local y el usuario no aceptó la nube. | Ofrece captura manual. |

Importante para los textos: `ok` quiere decir "la lectura cuadra", **no** "la lectura es correcta". Los números pueden cuadrar con un producto mal leído. Por eso la revisión es siempre obligatoria antes de guardar.

## 3. Mapa de pantallas (propuesta)

```
Inicio ──► Capturar / subir ──► Leyendo ──► [Consentimiento] ──► Revisión ──► Historial
   │                                                                              │
   └── Estado de la IA local                                       Detalle ◄──────┘
                                                                    Exportar CSV
```

### 3.1 Inicio y estado de la IA local

Qué muestra:
- Un botón principal "Escanear documento".
- El **estado de la IA local**, con uno de estos textos:
  - "IA local activa": el modelo está listo.
  - "IA local disponible, falta activarla": botón **Activar IA local**.
  - "Descargando el modelo (n %)": barra de progreso.
  - "Este equipo no tiene IA local: los documentos se leerán en la nube, siempre con tu permiso."
- El **contador** de documentos procesados: 🔒 en el dispositivo / ☁️ en la nube.

Reglas:
- El botón **Activar IA local** es obligatorio: el SDK exige que el modelo se inicialice después de un clic del usuario.
- El estado sale de `LanguageModel.availability()` de Chrome. Valores: `available`, `downloadable`, `downloading`, `unavailable`. Hay un ejemplo funcionando en `spikes/nano-check`.
- Si el navegador no es Chrome de escritorio 139 o superior, se muestra el último texto y todo sigue funcionando por la nube.

### 3.2 Capturar o subir

- Dos acciones: **Tomar foto** (cámara, en el celular) y **Subir archivo** (JPEG o PNG).
- Una guía de encuadre: "Acércate, que el documento ocupe toda la pantalla, con buena luz y de frente". La prueba mostró que una foto lejana se lee mal.
- **Propuesta:** aviso si la imagen tiene baja resolución antes de enviarla a leer.
- Los PDF no están soportados en el MVP (el modelo local solo admite JPEG y PNG).

### 3.3 Leyendo

- Un indicador de progreso y **dónde** se está leyendo: "Leyendo en tu dispositivo 🔒" o "Leyendo en la nube ☁️".
- La lectura local tarda del orden de 20 segundos en las pruebas (no es definitivo), así que el estado de espera tiene que ser claro y se puede cancelar.

### 3.4 Diálogo de consentimiento

Aparece solo cuando el núcleo llama a `pedirConsentimientoNube(motivo)`. Hay dos casos:

| Motivo | Texto propuesto |
|---|---|
| `lectura-no-cuadra` | "La lectura local no cuadra. ¿Enviar a la nube para un análisis más preciso?" y debajo la lista de lo que no cuadra, en lenguaje simple. |
| `sin-ia-local` | "Este equipo no puede leer documentos sin enviarlos a la nube. ¿Enviar este documento a la nube para leerlo?" |

Reglas:
- Dos botones: **Enviar a la nube** y **No enviar**. Ninguno es el predeterminado por teclado.
- Debe decir qué se envía (la imagen del documento) y a quién (Google, mediante Gemini).
- Si el usuario elige **No enviar**: en `lectura-no-cuadra` pasa a la revisión con los errores; en `sin-ia-local` pasa a captura manual.
- La app **nunca** envía nada a la nube sin este diálogo.

### 3.5 Revisión y edición

Es la pantalla más importante del producto.

- Arriba: el **badge de procedencia**, 🔒 "Procesada en tu dispositivo" o ☁️ "Procesada en la nube (autorizado)".
- La imagen del documento, ampliable, junto al formulario (en pantallas anchas) o arriba de él (en el celular).
- Formulario con todos los campos del `DocumentoExtraido`:
  - Cabecera: tipo de documento, emisor, RUT del emisor, receptor, folio, fecha.
  - Tabla de ítems editable (agregar y quitar filas): código, descripción, cantidad, precio unitario, subtotal, descuento, flete, neto de línea, impuesto específico.
  - Totales: neto, exento, depósito de envases, IVA, lista de otros impuestos (nombre y monto) y total.
  - Categoría.
- **Los hallazgos de la validación se muestran en el campo que corresponde** y en un resumen arriba. Cada hallazgo trae un código, un mensaje y a veces el valor esperado y el obtenido.
  - Errores: marcados en rojo.
  - Advertencias: en naranja.
- Al editar, la validación se vuelve a ejecutar al instante con `validarDocumento`, que es una función pura y rápida.
- **Sugerencias:** a veces la validación no solo detecta un error sino que propone la corrección (por ejemplo, "El neto probablemente es 25.613: coincide con la suma de las líneas, con el IVA y con el total"). La pantalla la muestra junto al campo con un botón **Aplicar** y otro **Ignorar**. La corrección **nunca se aplica sola**.
- Si el usuario llegó aquí por **entrada manual** (rechazó la nube), el formulario parte vacío y el origen queda como "manual", sin badge 🔒 ni ☁️.
- Botones: **Guardar** y **Descartar**. Guardar se permite aunque queden errores, pero con una confirmación clara ("Hay datos que no cuadran. ¿Guardar igual?").

### 3.6 Historial

- Lista de documentos guardados: fecha, emisor, folio, total, badge 🔒 / ☁️ y un indicador si quedó con hallazgos.
- El mismo **contador** de procedencia.
- Búsqueda y filtros simples (por fecha, emisor y procedencia).
- Tocar un documento abre el detalle (la pantalla de revisión en modo lectura, con opción de editar).

### 3.7 Exportar CSV

- Botón **Exportar** en el historial, para todo o para lo filtrado.
- **Propuesta de columnas:** una fila por ítem, repitiendo los datos de la cabecera: `fecha, folio, emisor, rutEmisor, tipoDocumento, procedencia, codigo, descripcion, cantidad, precioUnitario, subtotal, descuento, flete, netoLinea, impuestoEspecifico, neto, iva, total`. Los montos en pesos enteros y la fecha en ISO. A decidir: separador (`;` es más cómodo para Excel en español).

### 3.8 Privacidad (propuesta, si hay tiempo)

Una pantalla simple que explica qué se queda en el dispositivo y qué se envía a la nube, y un registro de los documentos que se enviaron (fecha y motivo). Refuerza el mensaje del producto.

## 4. Datos guardados

Todo queda en el navegador, en **IndexedDB**. Nada se guarda en un servidor por defecto.

Un registro por documento (propuesta):

```ts
interface RegistroDocumento {
  id: string;
  creadoEn: string;
  documento: DocumentoExtraido;
  validacion: Validacion;
  procedencia: "dispositivo" | "nube" | "manual";
  editadoPorUsuario: boolean;
  imagen?: Blob;
}
```

- La imagen del documento es opcional. **A decidir:** guardarla (más útil, ocupa espacio) o descartarla tras la revisión (más privado).
- Los contadores 🔒 / ☁️ se calculan a partir de `procedencia`, no se guardan aparte.

## 5. Estados y casos que las pantallas deben cubrir

- La IA local no está disponible o no está descargada.
- El modelo se está descargando.
- La lectura falla con un error (sin red, imagen no soportada): mensaje claro y opción de reintentar o de captura manual.
- La lectura devuelve datos incompletos: la revisión muestra los campos vacíos como "falta" y no como error silencioso.
- El usuario cancela mientras lee.
- El usuario cierra la app a mitad de camino (se pierde lo no guardado; **propuesta:** guardar un borrador).

## 6. Mensajes y tono

- Español de Chile, directo y sin tecnicismos. "Procesada en tu dispositivo", no "inferencia on-device".
- **A decidir:** idioma de la interfaz. Propuesta: español, con todos los textos en un solo archivo para poder traducirlos al inglés si el jurado lo necesita. El video lleva subtítulos en inglés.
- Nunca prometer "tus datos nunca salen de tu dispositivo". Lo correcto es "se procesa en tu dispositivo cuando es posible, y la nube solo se usa con tu permiso".

## 7. Lo que ya existe para que Augusto pruebe

- `spikes/nano-check/`: página de prueba desechable. Sirve para ver el estado real de Gemini Nano y cómo lee una factura, con la normalización y las reglas de validación funcionando. Se abre sirviendo la carpeta con `python3 -m http.server 5173` y entrando por `http://localhost:5173` desde Google Chrome (no Edge ni Brave).
- `.env.example`: variables de Firebase que hacen falta. Los valores reales no se suben al repo; se piden por fuera.

## 8. Qué sigue abierto

- Idioma de la interfaz.
- Si se guarda la imagen del documento.
- Columnas y separador del CSV.
- Qué hace la app ante una foto de baja calidad (aviso, recorte, contraste).
- Lectura por zonas: es una hipótesis que se está probando; si funciona, cambia el flujo de "Leyendo" porque habría varias lecturas por documento.

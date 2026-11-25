# Facturín — recepción y pagos (diseño)

Estado: **aprobado el 25-nov**, incluidas las reglas marcadas con **(decisión de Claude)**, que se propusieron al escribirlo.

Pantallas de referencia: [mockup](2026-11-25-facturin-recepcion-y-pagos-mockup.html) (abrir en el navegador; datos inventados). Continúa el diseño de [inteligencia de costos](2026-11-24-facturin-inteligencia-de-costos-design.md) y reemplaza su sección 4.5 en lo que toca a pantallas.

## 1. Intención

Facturín hoy termina en "foto → datos → historial". Eso se parece a mandarle la foto a Gemini a mano. El producto pasa a acompañar la llegada del proveedor: **lee la factura, ayuda a revisar lo recibido antes de firmar, avisa qué subió y recuerda cuándo pagar.**

El usuario describió el uso real así: cuando llega la factura se revisa y se firma, y después se comprueba que esté todo. El acuse de recibo impreso en una de las facturas de prueba dice que acredita la recepción "en total conformidad", así que Facturín propone contar antes de firmar. El efecto legal exacto **no está verificado** y la app no debe afirmarlo.

A los proveedores se les paga de ambas formas: al recibir y a crédito, normalmente a 30 o 60 días.

## 2. Alcance

**Entra**
1. Resultado al guardar: factura repetida, alzas, margen y precio sugerido (el cálculo ya existe).
2. Revisión antes de firmar: contar lo recibido y anotar faltantes o daños.
3. Mensaje al proveedor, editable, para compartir o copiar.
4. Plazo y vencimiento, con lectura de la condición de pago como sugerencia.
5. Pestaña Pagos y marcar pagada.
6. Recepción y pago visibles en Historial y Detalle, y avisos en la entrada de Escanear.
7. Cuatro fallos vistos el 24-nov: la revisión desborda a lo ancho en escritorio; el detalle no muestra flete ni impuesto específico; su texto de cuadre ignora los impuestos adicionales; la fecha "Guardado" usa UTC.

**No entra**
Pagos parciales, abonos y cuotas; notificaciones; conexión con bancos; enviar mensajes desde la app; registrar el reclamo en el SII; verificación con el timbre (se prueba aparte); inglés de las pantallas existentes, PWA y despliegue (siguen en el plan de entrega, fuera de este diseño).

**Anti-objetivos:** que la pantalla parezca un panel de gráficos; que contar demore al repartidor más de lo necesario (todo bien se resuelve con un toque); que algo bloquee guardar; que la IA calcule montos o fechas; que el texto suene a asesoría legal.

## 3. Restricciones

- Entrega: lunes 30-nov, 19:00 de Chile.
- `packages/core` no depende de DOM ni de Firebase.
- Todo queda en el equipo. La nube solo recibe la imagen, con consentimiento, como hoy.
- Las facturas ya guardadas deben seguir abriendo sin migración.
- La revisión de la lectura sigue siendo obligatoria antes de guardar.
- Sin comentarios en HTML ni CSS.

## 4. Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| **A. `recepcion` y `pago` opcionales en cada registro (elegido por el usuario)** | Sin migración de la base; borrar la factura borra todo lo suyo; el aviso de faltantes al pagar sale directo | Sin pagos parciales ni varios abonos |
| B. Almacenes separados de recepciones y pagos | Admite abonos, cuotas e historial de pagos | Migración a la versión 3, sincronización y mucho más código para el plazo disponible |

## 5. Recorrido

```
Foto → lectura → revisar y guardar
   factura → Antes de firmar → Pago y precios → fin
   boleta u otro → "Documento guardado" (como hoy)
```

| Lugar | Cambio |
|---|---|
| Escanear (`/inicio`) | Tras guardar una factura siguen "Antes de firmar" y "Pago y precios". La entrada suma avisos: facturas por recibir y pagos de los próximos 7 días o vencidos. |
| Historial | Cada factura marca: por recibir, con faltantes o recibida. |
| Detalle | Estado de recepción y de pago, alzas de esa factura, y acciones para contar, cambiar el plazo y marcar pagada. |
| Pagos (`/pagos`) | Pestaña nueva, tercera en la navegación. |

Las dos pantallas nuevas del recorrido son componentes que reciben un registro, para usarse desde Escanear y desde Detalle.

## 6. Datos

```ts
interface DocumentoExtraido {
  // …campos actuales
  plazoDias?: number | null        // 0 = contado; leído de la condición de pago
  fechaVencimiento?: string | null // ISO, solo si la factura la imprime
}

interface Diferencia {
  indice: number                   // posición del ítem al momento de contar
  descripcion: string
  facturado: number | null
  recibido: number                 // unidades que llegaron bien
  motivo: "falta" | "danado"
  montoAproximado: number | null   // pesos
}

interface Recepcion { revisadaEn: string; diferencias: Diferencia[] }
interface Pago { plazoDias: number | null; vencimiento: string; pagadoEn: string | null }

interface RegistroDocumento {
  // …campos actuales
  recepcion?: Recepcion
  pago?: Pago
}
```

- Sin `recepcion`, una factura está **por recibir**. Con `diferencias` vacías está **recibida**; si no, **con faltantes**.
- Los campos nuevos son opcionales: los registros viejos no cambian.
- `RepositorioDocumentos.actualizar` acepta además `recepcion` y `pago`.
- La diferencia guarda una copia de la descripción y la cantidad. Si después se editan los ítems, la recepción **no se recalcula**: se muestra lo anotado y se puede volver a contar. **(decisión de Claude)**
- El plazo recordado por proveedor va en el almacén `ajustes`, con nombre `plazo:<rutEmisor>`, detrás de una interfaz `RepositorioPlazos { obtenerPlazo(rut), guardarPlazo(rut, dias) }`. No cambia la versión de la base.

## 7. Reglas

### 7.1 Antes de firmar

- Muestra primero el aviso de repetida, si lo hay, y si las cuentas cuadran.
- "Llegó todo" guarda una recepción sin diferencias. "Revisar después" no guarda nada.
- Marcar productos uno a uno es una ayuda para contar; al marcar todos equivale a "Llegó todo". **(decisión de Claude)**
- En "Falta algo", cada línea permite indicar cuántas unidades llegaron bien, entre 0 y lo facturado, con botones o escribiendo el número, y si faltó o venía dañado. **(decisión de Claude)**
- Línea sin cantidad: solo "llegó" o "no llegó". Si no llegó, `recibido` es 0. **(decisión de Claude)**
- Factura sin ítems: solo "Llegó todo" y "Revisar después". **(decisión de Claude)**
- Con diferencias, el aviso es "Anótalo en la factura antes de firmar". Si el usuario ya firmó, puede continuar igual.

### 7.2 Monto aproximado de lo que falta **(decisión de Claude)**

```
base      = netoLinea, o (subtotal − descuento + flete), o cantidad × precioUnitario
proporción = (facturado − recibido) / facturado
monto     = redondear((base × 1,19 + impuestoEspecifico) × proporción)
```

Sin base, el monto es `null` y no se muestra cifra. Línea sin cantidad que no llegó: proporción 1. Se presenta siempre como aproximado y **no modifica el total** de la factura.

### 7.3 Mensaje al proveedor

Texto armado por código, sin IA: folio, fecha, cada diferencia (facturado, recibido, motivo, monto) y pedido de reposición o nota de crédito. Es editable. "Compartir" usa la función de compartir del navegador si existe; "Copiar" está siempre. Recibe el idioma como parámetro. La pantalla advierte que el mensaje no reemplaza el reclamo formal y que el plazo es de 8 días corridos desde que el SII recibe la factura (según la documentación del SII consultada; confirmar antes de publicar). La app no calcula la fecha límite porque no conoce esa recepción.

### 7.4 Plazo y vencimiento

Qué se preselecciona, en orden:
1. El vencimiento impreso en la factura.
2. La condición de pago leída (fecha de emisión más el plazo).
3. El plazo recordado del proveedor.
4. Nada: el usuario elige.

Con vencimiento impreso, el plazo sale de la diferencia con la fecha de emisión, para que nunca se contradigan; un vencimiento anterior a la emisión o a más de 365 días se considera mala lectura y se ignora. **(ajustado en la revisión final)**

Opciones: contado, 30, 60 u otro (se elige la fecha). Sin fecha de emisión, solo se puede elegir la fecha de vencimiento. Lo leído por la IA es siempre una sugerencia que el usuario confirma. Al confirmar un plazo de contado, 30 o 60 días se recuerda para ese proveedor; una fecha elegida a mano no se recuerda. Contado muestra además "Ya la pagué", marcado por defecto. **(decisión de Claude)** Salir sin confirmar deja la factura sin `pago`.

### 7.5 Alzas

Se usa `analizarCostos` tal como está. "Vender a $X" guarda ese precio en el libro de precios; "Ignorar" oculta la tarjeta hasta salir de la pantalla. Sin precio de venta se pregunta una vez. Si no hay ninguna factura anterior del proveedor, dice "Desde la próxima factura comparamos los precios". Si la hay y nada subió, dice "Sin alzas". `cargarConfigRemota()` se llama al abrir la app.

### 7.6 Pagos

- Solo facturas. Las boletas y "otro" se consideran pagadas al contado y no se listan.
- Grupos: vencidas (vencimiento anterior a hoy), próximos 7 días (de hoy a hoy + 7), más adelante, sin plazo definido, y pagadas.
- "Hoy" es la fecha local del equipo.
- "Por pagar" suma el total de las facturas con plazo y sin pagar. Las sin plazo se muestran aparte y no suman. **(decisión de Claude)**
- Las facturas con el mismo folio del mismo proveedor (sin contar ceros a la izquierda) son copias: cuenta una pagada antes que una con plazo, y esta antes que una sin plazo (entre iguales, la primera guardada); las demás se marcan "posible repetida". **(decisión de Claude, ajustada en la revisión final)**
- Las diferencias de la recepción aparecen junto al pago con el aviso de pedir la nota de crédito. El monto a pagar mostrado sigue siendo el total.
- "Marcar pagada" guarda la fecha y se puede deshacer.

## 8. Lectura de la condición de pago

El esquema y el prompt suman dos campos de texto opcionales: condición de pago y fecha de vencimiento, con la instrucción de omitirlos si no están impresos. La normalización convierte "contado" o "efectivo" en 0, "30 días" en 30 y la fecha a ISO; lo que no reconoce queda en `null`. Nano tiende a rellenar datos que no existen, así que nada de esto se guarda como pago sin confirmación. El formulario de revisión no necesita editar estos campos: se corrigen en "Pago y precios". **(decisión de Claude)**

Si agregar los campos empeora la lectura de lo demás en las pruebas, se retiran y el plazo queda manual.

## 9. Piezas del núcleo

Funciones puras en `packages/core`, con pruebas escritas primero:

| Función | Hace |
|---|---|
| `montoFaltante(item, recibido)` | Sección 7.2 |
| `mensajeProveedor(documento, recepcion, idioma)` | Sección 7.3 |
| `plazoDesdeCondicion(texto)` | Sección 8 |
| `calcularVencimiento(fecha, plazoDias)` | Fecha ISO más días |
| `sugerirPago(documento, plazoRecordado)` | Precedencia de 7.4 |
| `resumenPagos(registros, hoy)` | Grupos y sumas de 7.6 |

En la app: `actualizar` ampliado, `RepositorioPlazos` sobre IndexedDB y las pantallas.

## 10. Errores

Si falla el almacenamiento, la pantalla conserva lo marcado o elegido, muestra el mensaje y permite reintentar. Nada de lo nuevo llama a la IA ni necesita conexión.

## 11. Comprobación

- Pruebas unitarias de cada función del núcleo, con casos límite: cantidades nulas, sin base de precio, fin de mes y de año, hoy y hoy + 7, repetidas.
- Pruebas del repositorio: actualizar recepción y pago sin perder otros campos; registros viejos.
- Recorrido completo en un navegador: factura con un faltante, mensaje, plazo a 60 días, y el pago visible con su aviso.
- Una pasada real en Chrome del usuario, incluida la lectura local.

## 12. Reparto y orden

**Augusto se encarga del front**: las pantallas, sus textos, la navegación, los cuatro fallos de la sección 2 y la llamada a `cargarConfigRemota()`. El usuario y Claude se encargan del núcleo, el almacenamiento (`actualizar` y `RepositorioPlazos`) y la lectura de la condición de pago. Orden: resultado al guardar, antes de firmar, pagos, mensaje, lectura de la condición de pago. Si hay que recortar, se quita desde el final.

## 13. Riesgos

- Un código de producto mal leído cambia la clave del producto y puede ocultar un alza; la validación no lo detecta.
- Las cantidades de una factura pueden ser cajas o unidades; la app muestra el número tal como viene.
- Contar exige una lectura revisada. Si la lectura es mala o lenta, el repartidor espera.

## 14. Queda para quien construye

Textos finales, distribución en escritorio fuera de lo que muestra el mockup, nombres internos de componentes y forma de las pruebas de pantalla.

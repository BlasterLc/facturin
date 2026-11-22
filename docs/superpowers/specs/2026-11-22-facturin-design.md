# Facturín — lector privado de facturas y boletas con IA híbrida

Documento de diseño y resumen del proyecto. Hackathon **#BuildHybridAI 2026** (Google + Devpost).
Entrega: lunes 30 nov 2026, 14:00 PST (19:00 hora de Chile). Meta: entregar en la mañana del 30.

Las decisiones marcadas como **(decisión propuesta)** las tomó Claude y no se han confirmado explícitamente con el equipo.

## 1. Resumen en una frase

Facturín convierte la foto de una factura o boleta en datos estructurados y validados. Lo lee en el propio dispositivo (Gemini Nano en Chrome) cuando el equipo lo permite, y usa la nube solo cuando hace falta, siempre a la vista y con consentimiento del usuario.

## 2. Problema y público

Los minimarkets reciben facturas de proveedores todos los días (bebidas, abarrotes, lácteos) y las digitan a mano. Las herramientas de OCR que lo automatizan suben documentos con precios de costo y condiciones comerciales a servidores de terceros, y el dueño no siempre quiere eso.

Además, la mayoría de los dispositivos de un negocio pequeño (celulares de gama media, notebooks antiguos) no puede correr IA local. Una solución que funcione solo on-device no serviría a casi nadie hoy.

**Usuario objetivo:** dueños y encargados de minimarkets en Chile. El caso típico es sacar la foto con el celular en la mano, en la bodega o en el mostrador.

## 3. Propuesta de valor

1. **Lee cada documento donde el equipo lo permite y avisa dónde.** En un equipo compatible, la lectura es local y el documento no sale del dispositivo. En uno que no lo es, se usa la nube con aviso y consentimiento visible.
2. **No confía a ciegas en la IA.** Una validación determinista en código (no con IA) revisa que los números cuadren antes de aceptar la lectura. Solo si no cuadra se ofrece escalar a la nube.
3. **Es un OCR reutilizable.** Su núcleo es un paquete independiente que otras aplicaciones pueden llamar (ver sección 8).

## 4. Flujo híbrido (el diferenciador técnico)

1. El usuario sube o captura una imagen (JPEG/PNG).
2. **On-device primero:** `InferenceMode.PREFER_ON_DEVICE` con salida estructurada mediante JSON schema.
3. **Validación determinista:**
   - La suma de los ítems coincide con el neto, con tolerancia por redondeo.
   - En factura: neto × 1,19 ≈ total (IVA 19%). Las boletas normalmente muestran solo el total.
   - La fecha es válida y los campos obligatorios están presentes.
   - El RUT del emisor tiene dígito verificador válido (decisión propuesta).
4. **Escalamiento con consentimiento:** si la validación falla, se muestra "La lectura local no cuadra. ¿Enviar a la nube para un análisis más preciso?". Solo si el usuario acepta, se reintenta en la nube.
5. **Transparencia:** cada documento lleva un badge 🔒 "Procesada en tu dispositivo" o ☁️ "Procesada en la nube (autorizado)", más un contador de cuántos se procesaron en cada lado.
6. **Dispositivos sin Gemini Nano (por ejemplo, un celular):** la misma app usa la nube directamente, con aviso y consentimiento. Esto se muestra en el video como prueba del modo híbrido.

## 5. Plataforma

**Web (Chrome) con PWA instalable.** El celular se usa como canal de captura (cámara, ícono en pantalla de inicio, pantalla completa) y procesa en la nube con consentimiento. El PC con Chrome compatible procesa en local.

Por qué no app nativa (Android/iOS) en esta hackathon:
- El modo híbrido debe correr on-device en el video, y ningún dispositivo del equipo lo soporta: el Redmi 15 no está en la lista de AICore y el iPhone 13 no tiene Apple Intelligence.
- En 8 días, una app nativa es mucho más lenta que la web.
- Android nativo queda como paso siguiente en la hoja de ruta, si el equipo consigue un teléfono compatible.

**Restricciones técnicas del on-device (Chrome):**
- Solo Chrome de escritorio v139+ con el flag del modelo multimodal on-device activado en `chrome://flags`.
- Hay requisitos de hardware. El estado se verifica en `chrome://on-device-internals`.
- `initializeDeviceModel()` debe llamarse en o después de una interacción del usuario (botón "Activar IA local").
- Solo generación de un turno (no chat), con entrada de texto + imagen JPEG/PNG y salida estructurada JSON/enum.

## 6. Schema de extracción (propuesta, enfocada en facturas)

`tipo_documento` (factura | boleta | otro), `proveedor` / `comercio`, `rut_emisor`, `folio`, `fecha`, `items[]` { `descripcion`, `cantidad`, `precio_unitario`, `subtotal` }, `neto`, `iva`, `total`, `categoria` (enum: alimentacion, transporte, oficina, servicios, otro).

La factura pasa a ser el caso principal y la boleta el secundario (decisión propuesta). El schema es genérico a propósito: no incluye nada del modelo de datos de otros productos.

## 7. Alcance

**MVP:**
- Subir o capturar una imagen (JPEG/PNG).
- Extracción on-device, validación, escalamiento con consentimiento y badges.
- Formulario para editar y corregir los datos extraídos.
- Historial en IndexedDB y exportación a CSV.
- Tests en Jest para la lógica de validación.
- PWA instalable con captura por cámara (subida desde "si sobra tiempo" a MVP, decisión propuesta).

**Si sobra tiempo:** categorización automática, Firebase Auth + sincronización opcional con Firestore.

## 8. Arquitectura y relación con sistemas externos

Facturín es un proyecto **independiente y open source**. No incluye código, lógica ni modelo de datos de otros productos.

La dependencia va en una sola dirección: un sistema externo usa Facturín, y Facturín no sabe nada de él.

- **`packages/core`** (decisión propuesta): TypeScript puro, sin React ni Next. Contiene el schema de extracción, la validación determinista y el cliente híbrido con su política de escalamiento. Es lo que llamará un sistema externo como OCR de facturas y boletas.
- **App web/PWA:** capa delgada sobre el núcleo (interfaz, IndexedDB, CSV, badges).
- El integrador mapea la salida de Facturín a su propio modelo de datos, de su lado.

Cuando una tienda tenga un equipo compatible, la lectura pasa a ser local sin cambiar la integración.

**Visión futura (no se construye ahora):** el celular captura y envía la foto por un canal directo al PC del mostrador, donde corre Nano, sin pasar por la nube.

## 9. Stack

- Next.js con exportación estática, desplegado en **Firebase Hosting**.
- Firebase JS SDK **v12.5.0+** (`firebase/ai`: `getAI`, `getGenerativeModel`, `GoogleAIBackend`, `InferenceMode`).
- Nube: **Gemini Developer API** (plan gratis), con un modelo Flash-Lite actual (gemini-2.0 ya no está disponible).
- **App Check** con reCAPTCHA, y debug token en desarrollo.
- Jest para los tests.
- Node 22 LTS (hoy hay Node 18.19.1 instalado; se actualizará con nvm).

## 10. Objetivos, no objetivos y anti-objetivos

**Objetivos:** cumplir los requisitos obligatorios de la hackathon (Firebase AI Logic + Hybrid Inference SDK visible en el código, App Check, repo público con Apache 2.0, demo hosteada, video ≤3 min con subtítulos en inglés); mostrar el modo híbrido funcionando de verdad; que el núcleo sea reutilizable en un sistema externo.

**No objetivos:** app nativa, chat, soporte multi-país (el foco es Chile, IVA 19%), contabilidad completa.

**Anti-objetivos (fracaso aunque funcione técnicamente):**
- Prometer "tu factura nunca sale de tu dispositivo" cuando en celular va a la nube. El mensaje correcto es "privada cuando el hardware lo permite, y siempre transparente".
- Enviar algo a la nube sin consentimiento visible.
- Contaminar el repo con código o modelo de datos de otros productos.

## 11. Alternativas consideradas

- **A. Híbrido honesto (elegida):** web/PWA, local cuando se puede, nube con consentimiento, validación determinista como diferenciador. Factible en el plazo y honesta sobre la privacidad.
- **B. Celular captura, PC procesa:** mejor historia de privacidad, pero exige un canal directo celular-PC (por ejemplo WebRTC), frágil en una demo y riesgoso con esta fecha. Queda como visión futura.
- **C. Android nativo:** sin un teléfono compatible, el on-device no se vería en el video. Queda en la hoja de ruta.

## 12. Plan

| Día | Tarea |
|---|---|
| Dom 22 | Proyecto Firebase, AI Logic, App Check, repo con Apache 2.0, **confirmar que Gemini Nano corre en el notebook** |
| Lun 23 | Subida de imagen + extracción on-device con schema |
| Mar 24 | Validación, escalamiento con consentimiento, badges y tests en Jest |
| Mié 25 | Historial en IndexedDB, edición y exportación a CSV |
| Jue 26 | PWA y categorías; Auth + Firestore si hay tiempo |
| Vie 27 | Pulir UI y probar con 15–20 facturas y boletas reales |
| Sáb 28 | Deploy, README y diagrama de arquitectura |
| Dom 29 | Video y descripción para Devpost |
| Lun 30 | Margen de seguridad y entrega en la mañana |

**Guion del video (≤3 min):** problema del minimarket (15 s) → factura procesada on-device con 🔒 (40 s) → factura difícil que falla la validación y escala a la nube con permiso (40 s) → misma app desde el celular, directo a la nube con aviso (20 s) → historial y exportación (25 s) → arquitectura y núcleo reutilizable (40 s).

## 13. Pendientes abiertos

- Confirmar que Gemini Nano corre en el notebook (prueba del domingo 22). Si no corre, hay que replantear la demo.
- Revisar el reglamento de Devpost: el proyecto debe construirse en el período y nada de otros productos debe entrar al repo.
- Definir, junto al equipo integrador, el contrato de integración del núcleo (cómo lo llama el integrador). Es posterior a la hackathon.

---

## Project summary (English, for Devpost)

**Facturín** is a private invoice and receipt scanner for small businesses, built on Firebase AI Logic's hybrid inference. A shopkeeper snaps a photo of a supplier invoice and Facturín extracts the structured data with Gemini Nano directly in Chrome, so the document stays on the device whenever the hardware allows it.

Facturín never trusts the model blindly. A deterministic validator checks that line items add up and that net × 1.19 matches the total (Chile's 19% VAT). Only if the local reading fails validation does Facturín offer to send the document to the cloud, and only with the user's explicit consent. Every document carries a badge showing where it was processed, plus a counter of local versus cloud runs.

Most small-business devices cannot run on-device AI today. The same installable web app therefore falls back to the cloud, with a visible consent step, on phones without Gemini Nano. Privacy improves as hardware allows, and nobody is left out. The core extraction, validation and hybrid-routing logic is a standalone open-source package (Apache 2.0) that other tools, such as an ERP or POS, can call as an OCR service.

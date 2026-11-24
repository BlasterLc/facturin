# Facturín — inteligencia de costos, inglés y Remote Config (diseño)

Estado: **aprobado el 24-nov** (incluidas las cuatro reglas de cálculo de la sección 4.2). Baja a diseño la idea de [inteligencia de costos](2026-11-22-facturin-inteligencia-de-costos-idea.md), recortada a lo que cabe antes de la entrega (lunes 30-nov, mañana).

## 1. Intención

Facturín hoy termina en "foto → datos validados → CSV". El punto débil frente a los cuatro criterios de la hackathon (igual peso) es la calidad de la idea: leer facturas es lo obvio. Esta ampliación convierte la lectura en un **analista de costos privado del minimarket**: dice qué producto subió, qué precio de venta recupera el margen y qué factura está repetida. El análisis lo hace código determinista sobre el historial local; la IA solo lee.

## 2. Alcance

**Entra**
1. Alertas de alza de costo por producto contra la última factura del mismo proveedor.
2. Margen opcional y precio sugerido, con un "libro de precios" local (opción B acordada).
3. Aviso de factura repetida (nunca bloquea).
4. Inglés por defecto, con español disponible; mensajes de validación por código en un catálogo.
5. Remote Config: umbral de alza, margen objetivo por defecto y modelo de la nube, con valores por defecto en el código si falla.

**No entra (anti-objetivos)**
- Preguntas en lenguaje natural con Nano (riesgo: entiende mal; se reevalúa si sobra tiempo).
- Firestore y Auth: subir el historial contradice la historia de privacidad.
- Confirmación manual de "estos dos productos son el mismo" (v1 trata los dudosos como productos distintos).
- Video y texto de Devpost: se hacen con el producto terminado.
- Aplicar precios solos: la app solo sugiere.

Anti-objetivo de producto: si la pantalla parece un dashboard, falla. Todo en pesos y acciones.

## 3. Enfoques considerados

| Enfoque | Resultado |
|---|---|
| **A. Funciones puras en `packages/core` + libro de precios en IndexedDB** | **Elegido.** TDD, reutilizable por otros sistemas, sin IA en los números. |
| B. Todo en `apps/web` | Descartado: no reutilizable, peor de testear. |
| C. Nano compara las facturas | Descartado: puede inventar cifras. |

Inglés: catálogo por código en el núcleo (elegido) frente a traducir solo las pantallas (descartado: el video mezclaría idiomas).

## 4. Diseño

### 4.1 Núcleo (`packages/core`)

- `analizarCostos(registros, preciosVenta, config) → Alerta[]`, función pura.
- `detectarRepetida(nuevo, registros) → Repetida | null`.
- `RepositorioPrecios` (interfaz en el núcleo; implementación IndexedDB en la app): `obtener(clave)`, `guardar(clave, precioVenta)`, `listar()`, más `margenObjetivo` global editable.
- Catálogo `mensajes/{en,es}` y `mensajeDe(codigo, datos, idioma)`.

### 4.2 Reglas (decisiones mías, a confirmar)

- **Clave de producto:** `rutEmisor` + `codigo` si hay código; si no, `rutEmisor` + descripción normalizada (minúsculas, sin tildes ni signos, espacios colapsados). Dudosos = productos distintos.
- **Costo unitario:** `(netoLinea + impuestoEspecifico) / cantidad` cuando hay cantidad y neto; si no, `precioUnitario`. El impuesto específico (IABA, ILA) cuenta como costo porque el minimarket no lo recupera. *Confirmar con el usuario.*
- **Qué se compara:** el registro nuevo contra el último registro anterior del mismo `rutEmisor`, con fecha menor y **sin errores de validación**, para no generar alarmas por dígitos mal leídos (la nube confunde 6/8; ver hallazgos).
- **Alza:** variación ≥ `umbralAlzaPct` (por defecto 3 %) y mayor que $0.
- **Margen:** el precio de venta se ingresa **con IVA**; margen = `1 − costo / (venta / 1,19)`. Precio sugerido = `costoNuevo / (1 − margenObjetivo) × 1,19`, redondeado hacia arriba al múltiplo de $10. Margen objetivo por defecto 25 % (Remote Config), editable por el dueño.
- **Repetida:** (a) mismo `rutEmisor` y `folio`; o (b) mismo `rutEmisor`, `total` y `fecha` con folio distinto. Solo aviso.
- Sin historial o sin precio de venta: alerta de alza sin margen; nunca "sin datos todavía" como pantalla vacía.

### 4.3 Persistencia

Nuevo object store `precios` en IndexedDB (sube la versión de la base, con migración que conserve `documentos`). Todo queda en el equipo.

### 4.4 Inglés y Remote Config (app web)

- Idioma: inglés por defecto, selector es/en, preferencia en `localStorage`. Los textos de pantalla viven en un solo módulo por idioma.
- `lib/configRemota.ts`: inicializa Remote Config (con App Check ya activo), `minimumFetchIntervalMillis` bajo en desarrollo, valores por defecto en código. Claves: `umbral_alza_pct`, `margen_objetivo_pct`, `modelo_nube`. Remote Config no envía datos del usuario.

### 4.5 Pantallas (Augusto)

Las pantallas las construye Augusto. Este trabajo le entrega: la API (`analizarCostos`, `detectarRepetida`, repositorio de precios, `mensajeDe`) documentada en la guía de pantallas, y el boceto de la tarjeta de alza (sección 4 de la idea). El contrato `Hallazgo` no se rompe: se agrega `datos` y `mensaje` se mantiene hasta que las pantallas migren al catálogo.

## 5. Restricciones

- Nunca prometer "tus datos no salen del dispositivo": el mensaje es "en tu dispositivo cuando es posible, nube solo con tu permiso".
- Los números los calcula código, no la IA.
- Cuota gratuita de la nube: el análisis no llama a la IA.
- Compatibilidad con sistemas externos: el núcleo no puede depender de DOM ni de Firebase.

## 6. Qué queda para quien construya

- Valores exactos de redondeo y tolerancias de comparación (tests de límite).
- Forma exacta de la migración de IndexedDB.
- Estructura de módulos del catálogo de mensajes.
- Textos finales en inglés y español de cada alerta.

## 7. Pendientes ajenos a este diseño (para no perderlos)

Pantalla de revisión, historial y vistas (Augusto); PWA y cámara; validar tipo de imagen (HEIC/WEBP); facturas exentas; aviso de baja resolución; documentos reales; App Check obligatorio y despliegue en Hosting; limpieza del historial y token de depuración antes de hacer público el repo; README y Devpost en inglés; video al final.

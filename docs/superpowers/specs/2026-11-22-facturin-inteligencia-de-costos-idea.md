# Facturín — inteligencia de costos privada (idea)

Documento de **idea y experiencia**, no de implementación. Lo escribimos para analizarlo a fondo cuando termine la implementación de las primeras 11 tareas del [plan base](../plans/2026-11-23-facturin-proyecto-base.md). Antes de construir nada de esto hay que bajarlo a un diseño técnico y a un plan, y decidir cuánto cabe antes de la entrega (lunes 30 de noviembre, en la mañana).

Estado: **idea aprobada en lo general, sin análisis de alcance todavía.**

## 1. Por qué existe

El diseño actual es "foto → datos validados → CSV". Contra los cuatro criterios de la hackathon (igual peso, 1 a 5 cada uno), el punto débil es la **calidad de la idea**: leer facturas con IA multimodal es lo primero que se le ocurre a cualquiera. El diseño también termina en un CSV, así que le falta sentirse como producto completo.

| Criterio | Evaluación al escribir esto | Motivo |
|---|---|---|
| Implementación técnica | Alto | Escalamiento híbrido guiado por validación determinista. |
| Diseño | Medio | Flujo completo, pero termina en un CSV. |
| Impacto | Medio-alto | Problema real, falta un usuario concreto demostrado. |
| Calidad de la idea | Bajo | OCR de facturas es lo obvio. |

Además, el jurado puede decidir solo con el video y el texto, así que lo que se vea en 3 minutos es lo que cuenta.

## 2. La idea

**Facturín es el analista de costos privado del minimarket.** Lee las facturas de los proveedores y, con el historial, le dice al dueño qué subió, qué le conviene vender más caro y qué factura está repetida. El análisis ocurre en su equipo, porque los precios de costo son justo lo que no quiere entregar a terceros.

### Igualar la cancha

Las cadenas grandes ya tienen sistemas de compras que alertan alzas de proveedores, calculan márgenes por producto y detectan duplicados. El minimarket compite con una libreta y una carpeta de facturas. Facturín le da esa capacidad con una foto, gratis y con el equipo que ya tiene, sin entregar sus costos a un tercero.

Frase para el video: "Las cadenas ya saben cuándo su proveedor les sube el precio. Ahora tu minimarket también."

## 3. Las tres piezas

1. **Alertas de alza y de margen.** Se comparan los costos de cada producto con la última factura del proveedor. El dueño fija un margen por categoría y la app sugiere un precio de venta. Nada se aplica solo.
2. **Facturas repetidas.** Detecta la misma factura escaneada dos veces o con el folio cambiado.
3. **Preguntas sobre el negocio.** Una caja de texto ("¿cuánto gasté en bebidas este mes?", "¿quién me vende más barato el aceite?"). Gemini Nano **solo entiende la pregunta**; los números los calcula el código sobre el historial. La IA no puede inventar una cifra. Es el mismo principio de la validación determinista, aplicado a las respuestas.

## 4. Cómo se ve

Aparece justo después de revisar la lectura (que sigue siendo obligatoria):

```
┌─────────────────────────────────────────┐
│ 🔒 Procesada en tu dispositivo          │
│ Distribuidora Andes · Factura 48213     │
│ Total $412.380                          │
├─────────────────────────────────────────┤
│ ⚠ 3 productos subieron desde la última  │
│   factura de este proveedor             │
│                                         │
│ Coca-Cola 1,5 L    $980 → $1.060  +8 %  │
│   Vendes a $1.490 · margen 29 % → 22 %  │
│   [Sugerir $1.590]  [Ignorar]           │
│                                         │
│ Leche entera 1 L   $790 → $830    +5 %  │
│ Aceite 900 ml      $1.850 → $2.010 +9 % │
├─────────────────────────────────────────┤
│ ⚠ Parece repetida: igual a la factura   │
│   48213 del 12 de noviembre             │
└─────────────────────────────────────────┘
```

(Los datos del ejemplo son inventados.)

**Tono:** todo en pesos y acciones ("esto subió $80; vendiendo a $1.590 recuperas tu margen"). Sin paneles, gráficos ni porcentajes sueltos. Si la pantalla parece un dashboard, se pierde la idea de igualar la cancha.

## 5. Cómo se usa lo híbrido

- **Leer la factura:** Nano en local si el equipo lo permite; si la lectura no cuadra o no hay Nano, la nube con permiso (igual que el diseño actual).
- **Entender la pregunta:** primero en local. Sin Nano, se ofrece la nube enviando **solo el texto de la pregunta**, nunca precios ni historial, y el diálogo lo dice así.
- **Remote Config:** controla los umbrales de escalamiento y el modelo de la nube. Es otro producto de Firebase usado de verdad.
- **Firestore:** se deja fuera a propósito. Subir el historial contradice la historia de privacidad.

Mensaje a los jueces: "la IA lee y entiende; el código decide los números; tus costos nunca salen sin permiso".

## 6. Guion del video (≤3 min)

1. Problema: el minimarket y la factura del proveedor (15 s).
2. Lectura local con 🔒 y la lista de alzas (35 s).
3. Factura difícil: no cuadra, pide permiso para la nube (35 s).
4. Pregunta "¿cuánto gasté en bebidas?" con respuesta local (30 s).
5. Misma app desde el celular, nube con aviso (20 s).
6. Factura repetida detectada (15 s).
7. Arquitectura y núcleo reutilizable (30 s).

## 7. Matices honestos y riesgos

- **La privacidad no es pareja.** La lectura local solo funciona en Chrome de escritorio compatible. Un celular de gama media o un notebook antiguo va a la nube con permiso. El análisis de costos es código común y funciona igual en todos. Mensaje correcto: "privado cuando el equipo lo permite, transparente siempre", no "privado para todos".
- **El valor aparece con el uso.** Las alzas se ven desde la segunda factura del mismo proveedor. La primera factura debería mostrar algo útil igual (por ejemplo, margen por producto con el precio de venta que ingrese el dueño) y no un "sin historial todavía".
- **La demo necesita historial.** Hacen falta al menos 2 o 3 facturas reales del mismo proveedor en fechas distintas. Si no hay, el video puede usar datos de ejemplo, **diciéndolo**.
- **Reconocer que dos descripciones son el mismo producto no es trivial.** Idea de partida: coincidencia por código y descripción normalizada, con confirmación del usuario en los casos dudosos. Es lo más incierto de estimar.
- **Preguntas con Nano:** un modelo pequeño puede entender mal la pregunta. Hay que decidir cómo se muestra "esto fue lo que entendí" antes de calcular.

## 8. Qué hay que decidir al analizarlo

- Cuánto de las tres piezas cabe en los días que queden tras las 11 tareas. Mi orden de prioridad: alertas de alza y margen, preguntas, facturas repetidas.
- Cómo se hace la coincidencia de productos entre facturas.
- Dónde vive el margen por categoría y el precio de venta actual de cada producto, y cómo se ingresan sin fricción.
- De dónde sale el historial de la demo.
- Si la solicitud de cuota de Google (cierra el miércoles 25 de noviembre a las 10:00 PT) vale la pena pedirla.

## 9. Fuera de alcance de esta idea

App nativa, multi-país, contabilidad completa, subir el historial a un servidor.

# Firebase AI Logic: API verificada (Tarea 7)

Verificado el 2026-11-22 contra:

- Paquete instalado: `firebase@13.4.0` (subpaquete `firebase/ai` → `@firebase/ai@3.1.0`). Tipos en `node_modules/@firebase/ai/dist/ai-public.d.ts`; implementación revisada en `node_modules/@firebase/ai/dist/esm/index.esm.js`.
- Documentación: https://firebase.google.com/docs/ai-logic/hybrid-on-device-inference, https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options, https://firebase.google.com/docs/ai-logic/hybrid/web/generate-structured-output, https://firebase.google.com/docs/ai-logic/models.

La documentación y los tipos instalados coinciden en todo lo que usa el diseño.

**Sin confirmar con una llamada real a la nube:** todo lo de esta nota sale de la documentación y del código del SDK instalado. Todavía no se ha hecho ninguna llamada real a Gemini en la nube, así que **no está confirmado** que `responseJsonSchema` funcione como se espera ni que el modelo `gemini-3.5-flash-lite` responda en el proyecto de Firebase. Hay que comprobarlo con una lectura real antes de darlo por bueno.

## Nombres confirmados

| Elemento | Valor en 13.4.0 |
|---|---|
| Inicialización | `getAI(app?, { backend: new GoogleAIBackend() })` → `AI` |
| Modelo | `getGenerativeModel(ai, ModelParams \| HybridParams, requestOptions?)` → `GenerativeModel` |
| `HybridParams` | `{ mode: InferenceMode; onDeviceParams?: OnDeviceParams; inCloudParams?: ModelParams }` |
| `InferenceMode` | `PREFER_ON_DEVICE = "prefer_on_device"`, `ONLY_ON_DEVICE = "only_on_device"`, `ONLY_IN_CLOUD = "only_in_cloud"`, `PREFER_IN_CLOUD = "prefer_in_cloud"` |
| `OnDeviceParams` | `{ createOptions?: LanguageModelCreateOptions; promptOptions?: { responseConstraint?: object } }` |
| Imagen | parte `{ type: "inlineData", inlineData: { mimeType, data /* base64 */ } }` (en 13.x las partes llevan el discriminante `type`; el texto es `{ type: "text", text }`) |
| MIME locales | el adaptador de Chrome solo admite `image/jpeg` e `image/png` (`ChromeAdapterImpl.SUPPORTED_MIME_TYPES`) |
| Llamada | `model.generateContent(request \| string \| Array<string \| Part>)` → `result.response.text()` |
| Modelo local | `GenerativeModel.initializeDeviceModel(onDownloadProgress?: (p: number) => void)`; debe llamarse tras una interacción del usuario |
| Flash-Lite vigente | `gemini-3.5-flash-lite` (también es `DEFAULT_HYBRID_IN_CLOUD_MODEL` del SDK; `gemini-2.5-flash-lite` ya se reemplaza). Sin confirmar con una llamada real. |
| SDK mínimo para híbrido | v12.5.0; Chrome de escritorio 139+ |

## Salida estructurada

La guía híbrida de salida estructurada usa el mismo schema en los dos lados: `onDeviceParams.promptOptions.responseConstraint` (local) y `inCloudParams.generationConfig` con `responseMimeType: "application/json"` (nube). La guía lo muestra con `responseSchema`; los tipos de 13.4.0 tipan `responseSchema` como `TypedSchema | SchemaRequest` (el formato OpenAPI de los builders `Schema.*`) y ofrecen `responseJsonSchema` para JSON Schema plano (`responseMimeType` obligatorio en `application/json`, y no se puede combinar con `responseSchema`).

Decisión: `esquemaDocumento` es JSON Schema plano (el `completaSchema` del spike) y se pasa como `responseConstraint` en el dispositivo y como `responseJsonSchema` en la nube. Los builders `Schema.object/integer/string/...` existen, pero no hacen falta. Que la nube acepte `responseJsonSchema` con este schema **no está confirmado** con una llamada real.

## Comportamientos del SDK que afectan el diseño

1. **`ONLY_ON_DEVICE` sin `LanguageModel` va a la nube.** `getGenerativeModel` solo crea el `ChromeAdapter` si existe el global `LanguageModel` (y si el `AI` viene de la entrada de navegador). Sin adaptador, `callCloudOrDevice` llama directo a la nube sin mirar el modo. La entrada de Node (`index.node.mjs`) construye el `AIService` sin `chromeAdapterFactory`, así que con un `AI` de esa entrada pasa lo mismo aunque `LanguageModel` exista. Por eso `extraer(..., "dispositivo")` rechaza antes de crear el modelo si falta `LanguageModel` o si `ai.chromeAdapterFactory` no es una función.
2. Con `ONLY_ON_DEVICE` y disponibilidad `unavailable`, el SDK lanza `API_NOT_ENABLED`. Con `downloadable`/`downloading`, espera la descarga en curso y luego crea la sesión. No cae a la nube.
3. Con `ONLY_IN_CLOUD`, el SDK no consulta el modelo local.
4. `getGenerativeModel` con `mode` ignora (y advierte) cualquier clave que no sea `mode`, `onDeviceParams` o `inCloudParams`: la configuración de la nube va en `inCloudParams`.
5. Las opciones de sesión por defecto del SDK son `expectedInputs: [{type:"text",languages:["en"]},{type:"image"}]` y `expectedOutputs: [{type:"text",languages:["en"]}]`, las mismas del spike. El adaptador las pasa a `LanguageModel.availability` y `LanguageModel.create`.
6. **Cancelar un envío a la nube.** `generateContent(request, singleRequestOptions?)` acepta `SingleRequestOptions.signal` (un `AbortSignal`). En `makeRequest` el SDK lanza un `AbortError` si la señal ya está abortada (antes de pedir el token de App Check) y la combina con la del `fetch`, así que abortarla durante el token o el envío corta la petición. Según los tipos, cancelar no detiene la petición en el servidor si ya llegó. El adaptador pasa la señal que recibe en `extraer` y además comprueba `signal.aborted` justo antes de llamar a `generateContent`.

## Activación del modelo local

La documentación pide `model.initializeDeviceModel(cb)` tras un clic. Internamente hace `LanguageModel.availability(createOptions)` y, si es `downloadable`/`downloading`, `LanguageModel.create({...createOptions, monitor})`, con el progreso en `e.loaded`. Es lo mismo que hace el spike.

`activarIALocal(onProgreso)` no recibe un `AI` (firma fijada en el plan), así que llama a `LanguageModel.create` directamente con las mismas `createOptions` que usa el adaptador. La descarga la gestiona Chrome para todo el origen, así que el modelo queda listo también para el SDK. Si la disponibilidad es `unavailable`, rechaza sin crear nada. `disponibleLocal()` solo devuelve `true` con `"available"`, de modo que el núcleo nunca pide una lectura local con el modelo a medio descargar.

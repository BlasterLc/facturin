# Banco de pruebas de la lectura local

Lee documentos con Gemini Nano, varias veces y sin intervención, y compara el resultado con los valores reales aplicando las reglas de `packages/core`. Sirve en WSL con Google Chrome instalado en Windows.

## Uso

Desde la raíz del repo, con la app levantada (`npm run dev -w apps/web`):

```bash
spikes/banco-nano/correr.sh test1.png test2.png
spikes/banco-nano/correr.sh -m v3 -n 5 test1.png
spikes/banco-nano/correr.sh -p test2.png
```

| Opción | Efecto |
|---|---|
| `-m gemma4` o `-m v3` | Modelo local. Por defecto, `gemma4`. |
| `-n 5` | Lecturas por imagen. Por defecto, 3. |
| `FACTURIN_URL=https://facturin-b6e95.web.app` (variable) | Lee contra el sitio publicado en vez de `http://localhost:3000`. |
| `-p` | Pide `samplingMode: "most-predictable"`, una función experimental de Chrome. Con v3 y una factura densa llegó a no responder. |

Las imágenes se buscan en la carpeta de Descargas de Windows.

## Qué hace

1. Crea un perfil de Chrome aparte en `%LOCALAPPDATA%\Temp\facturin-banco` y copia ahí los modelos ya instalados (varios GB). El perfil normal solo se lee.
2. Abre una ventana de Chrome con control remoto en el puerto 9333 y la cierra al terminar. No toca otras ventanas.
3. Bloquea las direcciones de la nube en esa pestaña y nunca acepta el permiso: no gasta cuota.
4. Captura la respuesta cruda del modelo y la guarda en `resultados/`.

Antes de la primera corrida, el modelo elegido tiene que estar descargado en el Chrome normal. Gemma 4 se activa en `chrome://flags/#gemma4-for-built-in-ai`.

## Documentos ficticios

`documentos/` tiene dos boletas y dos facturas de un mismo proveedor, con empresas, RUT y precios inventados; la segunda factura sube dos precios, para ver las alertas. Se generan con `python3 documentos/generar.py` (necesita Pillow y las fuentes Liberation). Para leerlos con el banco, copia las imágenes a una carpeta de Descargas, por ejemplo `facturin-demo`:

```bash
spikes/banco-nano/correr.sh -n 5 facturin-demo/boleta-detalle.png facturin-demo/factura-1.png
```

## Valores esperados

`esperados.json` contiene los de las imágenes de ejemplo con datos ficticios y `documentos/esperados.json`, los de los documentos ficticios. Los de documentos reales van en `esperados.local.json`, que no se sube: ningún dato ni imagen de un documento real entra al repo.

Para borrar el perfil de prueba, elimina la carpeta `%LOCALAPPDATA%\Temp\facturin-banco` con Chrome de prueba cerrado.

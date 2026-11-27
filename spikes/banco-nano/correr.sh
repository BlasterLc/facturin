#!/usr/bin/env bash
set -euo pipefail

aqui=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$aqui/../.." && pwd)
modelo=gemma4
extra='{}'
banderas=()
veces=3
base=${FACTURIN_URL:-http://localhost:3000}
url=$base/inicio

while getopts 'm:pn:' opcion; do
  case $opcion in
    m) modelo=$OPTARG ;;
    p) extra='{samplingMode:"most-predictable"}'; banderas+=(prompt-api-sampling-mode@1) ;;
    n) veces=$OPTARG ;;
    *) echo "uso: $0 [-m gemma4|v3] [-p] [-n veces] imagen..." >&2; exit 2 ;;
  esac
done
shift $((OPTIND - 1))

[ $# -gt 0 ] || { echo "uso: $0 [-m gemma4|v3] [-p] [-n veces] imagen..." >&2; exit 2; }
[[ $veces =~ ^[0-9]+$ ]] || { echo "-n debe ser un número" >&2; exit 2; }
case $modelo in
  gemma4) banderas+=(gemma4-for-built-in-ai@1) ;;
  v3) ;;
  *) echo "modelo desconocido: $modelo" >&2; exit 2 ;;
esac

curl -sf -o /dev/null --max-time 60 "$url" || { echo "No responde $url (¿levantaste la app: npm run dev -w apps/web?)" >&2; exit 1; }

lista_ps() {
  local salida=() valor
  for valor in "$@"; do salida+=("'${valor//\'/\'\'}'"); done
  local IFS=,
  echo "@(${salida[*]:-})"
}

ejecutar() {
  timeout "$1" powershell.exe -NoProfile -NonInteractive -Command "$2" 2>&1 | tr -d '\r' | { grep -v VoidTaskResult || true; }
}

cerrar() { ejecutar 40 "$(cat "$aqui/cerrar.ps1")"; }
trap cerrar EXIT

cerrar
ejecutar 600 "$(cat "$aqui/preparar.ps1")"
ejecutar 90 "\$base = '$base'; \$banderas = $(lista_ps ${banderas[@]+"${banderas[@]}"})
$(cat "$aqui/reiniciar.ps1")"
ejecutar 260 "\$base = '$base'
$(cat "$aqui/cdp.ps1" "$aqui/activar.ps1")"

mkdir -p "$aqui/resultados"
salida="$aqui/resultados/$(date +%Y%m%d-%H%M%S)-$modelo.jsonl"
ejecutar $((60 + 160 * veces * $#)) "\$base = '$base'; \$imagenes = $(lista_ps "$@"); \$veces = $veces; \$extra = '$extra'
$(cat "$aqui/cdp.ps1" "$aqui/leer.ps1")" | { grep --line-buffered '^RESULTADO' || true; } > "$salida"

nucleo=$(mktemp -d)
(cd "$repo" && npx tsc --outDir "$nucleo" --module commonjs --target es2022 --skipLibCheck packages/core/src/normalizarDocumento.ts packages/core/src/validar.ts)
NUCLEO="$nucleo" node "$aqui/analizar.js" "$salida"
rm -rf "$nucleo"
echo "respuestas crudas: $salida"

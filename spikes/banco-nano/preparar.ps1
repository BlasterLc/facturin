$ErrorActionPreference = 'Stop'
$origen = Join-Path $env:LOCALAPPDATA 'Google\Chrome\User Data'
$perfil = Join-Path $env:LOCALAPPDATA 'Temp\facturin-banco\perfil'
New-Item -ItemType Directory -Force -Path $perfil | Out-Null
function Copiar($desde, $hacia) {
  if ((Test-Path -LiteralPath $desde) -and -not (Test-Path -LiteralPath $hacia)) {
    New-Item -ItemType Directory -Force -Path (Split-Path $hacia) | Out-Null
    Copy-Item -LiteralPath $desde -Destination $hacia -Recurse
    'copiado: ' + (Split-Path $hacia -Leaf)
  }
}
Copiar (Join-Path $origen 'OptimizationGuideModelsManifest') (Join-Path $perfil 'OptimizationGuideModelsManifest')
$modelos = Join-Path $origen 'OptGuideManifestModel'
if (Test-Path -LiteralPath $modelos) {
  Get-ChildItem -LiteralPath $modelos -Directory | ForEach-Object { Copiar $_.FullName (Join-Path $perfil ('OptGuideManifestModel\' + $_.Name)) }
}
$v3 = Join-Path $origen 'OptGuideOnDeviceModel'
if (Test-Path -LiteralPath $v3) {
  Get-ChildItem -LiteralPath $v3 -Directory | ForEach-Object { Copiar $_.FullName (Join-Path $perfil ('OptGuideManifestModel\5ab6799b9cd59e4f9cbe1f4a80f5529074ea873af991002643860336a6388663\' + $_.Name)) }
}
$estadoPerfil = Join-Path $perfil 'Local State'
if (-not (Test-Path -LiteralPath $estadoPerfil)) {
  $estado = Get-Content -LiteralPath (Join-Path $origen 'Local State') -Raw -Encoding UTF8 | ConvertFrom-Json
  $nuevo = @{ browser = @{ enabled_labs_experiments = @() }; optimization_guide = ($estado.optimization_guide | Select-Object -Property on_device, model_execution) }
  [IO.File]::WriteAllText($estadoPerfil, ($nuevo | ConvertTo-Json -Depth 40 -Compress))
}

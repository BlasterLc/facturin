$ErrorActionPreference = 'Stop'
$perfil = Join-Path $env:LOCALAPPDATA 'Temp\facturin-banco\perfil'
$ruta = Join-Path $perfil 'Local State'
$estado = Get-Content -LiteralPath $ruta -Raw -Encoding UTF8 | ConvertFrom-Json
$estado.browser | Add-Member -Force -NotePropertyName enabled_labs_experiments -NotePropertyValue @($banderas)
[IO.File]::WriteAllText($ruta, ($estado | ConvertTo-Json -Depth 40 -Compress))
Start-Process -FilePath 'C:\Program Files\Google\Chrome\Application\chrome.exe' -ArgumentList @("--user-data-dir=`"$perfil`"", '--remote-debugging-port=9333', '--no-first-run', '--no-default-browser-check', 'http://localhost:3000/inicio')
Start-Sleep -Seconds 8
'reiniciado con: ' + ($banderas -join ', ')

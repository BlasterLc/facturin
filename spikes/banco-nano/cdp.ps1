$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$pagina = (Invoke-RestMethod 'http://127.0.0.1:9333/json/list') | Where-Object { $_.type -eq 'page' -and $_.url -like 'http://localhost:3000*' } | Select-Object -First 1
if (-not $pagina) { throw 'No hay pestana de la app en el Chrome de prueba' }
$ws = New-Object Net.WebSockets.ClientWebSocket
$sin = [Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$pagina.webSocketDebuggerUrl, $sin).GetAwaiter().GetResult()
$script:id = 0
function Cdp($metodo, $params = @{}) {
  $script:id++
  $json = @{ id = $script:id; method = $metodo; params = $params } | ConvertTo-Json -Depth 20 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $ws.SendAsync((New-Object ArraySegment[byte] -ArgumentList @(,$bytes)), 'Text', $true, $sin).GetAwaiter().GetResult()
  $buf = New-Object byte[] 65536
  while ($true) {
    $ms = New-Object IO.MemoryStream
    do {
      $r = $ws.ReceiveAsync((New-Object ArraySegment[byte] -ArgumentList @(,$buf)), $sin).GetAwaiter().GetResult()
      $ms.Write($buf, 0, $r.Count)
    } while (-not $r.EndOfMessage)
    $m = [Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
    if ($m.id -eq $script:id) { if ($m.error) { throw "$metodo : $($m.error.message)" }; return $m.result }
  }
}
function Js($codigo) {
  $r = Cdp 'Runtime.evaluate' @{ expression = $codigo; awaitPromise = $true; returnByValue = $true; userGesture = $true }
  if ($r.exceptionDetails) { throw "JS: $($r.exceptionDetails.exception.description)" }
  $r.result.value
}
Cdp 'Network.enable' | Out-Null
Cdp 'Network.setBlockedURLs' @{ urls = @('*firebasevertexai.googleapis.com*', '*generativelanguage.googleapis.com*') } | Out-Null

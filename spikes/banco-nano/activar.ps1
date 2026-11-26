$opciones = "{ expectedInputs: [{type:'text',languages:['en']},{type:'image'}], expectedOutputs: [{type:'text',languages:['en']}] }"
$estado = 'sin intentos'
foreach ($intento in 1..4) {
  $estado = Js "(async () => Promise.race([LanguageModel.create($opciones).then(s => { s.destroy(); return 'listo'; }, e => String(e)), new Promise(f => setTimeout(() => f('sin respuesta'), 45000))]))()"
  "modelo, intento ${intento}: $estado"
  if ($estado -eq 'listo') { break }
  Cdp 'Page.reload' | Out-Null
  Start-Sleep -Seconds 8
}
$ws.Dispose()
if ($estado -ne 'listo') { throw 'El modelo local no quedo listo.' }

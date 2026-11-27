Cdp 'Page.enable' | Out-Null
$gancho = @'
(() => {
  window.__crudo = []; 
  const LM = window.LanguageModel; if (!LM) return;
  const crear = LM.create.bind(LM);
  LM.create = async (...a) => {
    const extra = __EXTRA__;
    let s;
    try { s = await crear({ ...(a[0] || {}), ...extra }, ...a.slice(1)); }
    catch (e) { window.__crudo.push({ error: "create: " + String(e), ms: 0 }); throw e; }
    window.__ajustes = { pedido: extra, temperature: s.temperature ?? null, topK: s.topK ?? null, samplingMode: s.samplingMode ?? null };
    const p = s.prompt.bind(s);
    s.prompt = async (...b) => { const t0 = performance.now(); try { const r = await p(...b); window.__crudo.push({ texto: r, ajustes: window.__ajustes, ms: Math.round(performance.now() - t0) }); return r; } catch (e) { window.__crudo.push({ error: String(e), ms: Math.round(performance.now() - t0) }); throw e; } };
    return s;
  };
})()
'@
if (-not $extra) { $extra = '{}' }
Cdp 'Page.addScriptToEvaluateOnNewDocument' @{ source = $gancho.Replace('__EXTRA__', $extra) } | Out-Null
foreach ($vez in 1..$veces) {
  foreach ($img in $imagenes) {
    Cdp 'Page.navigate' @{ url = 'http://localhost:3000/inicio' } | Out-Null
    $listo = $false
    foreach ($i in 1..60) {
      Start-Sleep -Milliseconds 700
      if (Js '(() => { const b = [...document.querySelectorAll("button")].find(x => (x.textContent.includes("Subir archivo") || x.textContent.includes("Upload file"))); return !!(window.__crudo && b && !b.disabled); })()') { $listo = $true; break }
    }
    if (-not $listo) { "RESULTADO " + (@{ imagen = $img; vez = $vez; fallo = 'la pantalla no quedo lista' } | ConvertTo-Json -Compress); continue }
    $o = Cdp 'Runtime.evaluate' @{ expression = 'document.querySelector("input[type=file]:not([capture])")' }
    Cdp 'DOM.setFileInputFiles' @{ files = @((Join-Path $env:USERPROFILE "Downloads\$img").Replace('/', '\')); objectId = $o.result.objectId } | Out-Null
    $reloj = [Diagnostics.Stopwatch]::StartNew()
    $salida = $null
    while ($reloj.Elapsed.TotalSeconds -lt 150) {
      Start-Sleep -Seconds 1
      $salida = Js '(() => window.__crudo.length ? JSON.stringify(window.__crudo[0]) : null)()'
      if ($salida) { break }
    }
    Start-Sleep -Milliseconds 800
    $vista = Js '(() => document.body.innerText.replace(/\s+/g," ").slice(0,160))()'
    "RESULTADO " + (@{ imagen = $img; vez = $vez; segundos = [math]::Round($reloj.Elapsed.TotalSeconds); respuesta = $salida; pantalla = $vista } | ConvertTo-Json -Compress)
  }
}
$ws.Dispose()

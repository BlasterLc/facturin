const fs = require("fs");
const path = require("path");

const nucleo = process.env.NUCLEO;
const { normalizarDocumento } = require(path.join(nucleo, "normalizarDocumento"));
const { validarDocumento } = require(path.join(nucleo, "validar"));

const leerJson = (nombre) => {
  const ruta = path.join(__dirname, nombre);
  return fs.existsSync(ruta) ? JSON.parse(fs.readFileSync(ruta, "utf8")) : {};
};
const esperados = { ...leerJson("esperados.json"), ...leerJson("documentos/esperados.json"), ...leerJson("esperados.local.json") };

// null esperado admite 0: las pantallas muestran ambos como vacío.
const igual = (leido, esperado) => {
  if (esperado === null) return leido === null || leido === undefined || leido === 0;
  if (typeof esperado === "string") return String(leido ?? "").toLowerCase() === esperado.toLowerCase();
  return leido === esperado;
};

function diferencias(doc, esperado) {
  const mal = [];
  for (const [campo, valor] of Object.entries(esperado)) {
    if (campo !== "items" && !igual(doc[campo], valor)) mal.push([campo, doc[campo]]);
  }
  if (esperado.items) {
    let celdas = 0;
    let bien = 0;
    esperado.items.forEach((fila, i) => {
      for (const [campo, valor] of Object.entries(fila)) {
        celdas++;
        if (doc.items[i] && igual(doc.items[i][campo], valor)) bien++;
      }
    });
    if (bien !== celdas || doc.items.length !== esperado.items.length) {
      mal.push(["items", `${doc.items.length} filas, ${bien}/${celdas} celdas`]);
    }
  }
  return mal;
}

const resumen = {};
for (const linea of fs.readFileSync(process.argv[2], "utf8").split("\n")) {
  if (!linea.startsWith("RESULTADO ")) continue;
  const r = JSON.parse(linea.slice(10));
  const acum = (resumen[r.imagen] ??= { lecturas: 0, exactas: 0, sinAviso: 0, sinRespuesta: 0, distintas: new Set(), segundos: [] });
  acum.lecturas++;
  let texto;
  let crudo;
  try {
    texto = JSON.parse(r.respuesta).texto;
    crudo = JSON.parse(texto);
  } catch {
    acum.sinRespuesta++;
    console.log(`${r.imagen} #${r.vez}: sin respuesta legible (${r.fallo ?? r.pantalla})`);
    continue;
  }
  acum.distintas.add(texto);
  acum.segundos.push(r.segundos);
  const doc = normalizarDocumento(crudo);
  const v = validarDocumento(doc);
  const hallazgos = [...v.errores, ...v.advertencias].map((h) => h.codigo);
  const esperado = esperados[path.basename(r.imagen)];
  if (!esperado) {
    console.log(`${r.imagen} #${r.vez} ${r.segundos}s sin valores esperados; avisos=[${hallazgos}]`);
    continue;
  }
  const mal = diferencias(doc, esperado);
  // Si el RUT ya viene inválido en la imagen, ese hallazgo no avisa de los demás errores.
  const rutLeidoBien = igual(doc.rutEmisor, esperado.rutEmisor);
  const avisos = hallazgos.filter((c) => !(c === "RUT_INVALIDO" && rutLeidoBien));
  if (mal.length === 0) acum.exactas++;
  else if (avisos.length === 0) acum.sinAviso++;
  console.log(`${r.imagen} #${r.vez} ${r.segundos}s avisos=[${hallazgos}] mal=${JSON.stringify(mal)}`);
}

console.log("\nimagen | lecturas | exactas | con errores sin aviso | sin respuesta | respuestas distintas | segundos");
for (const [imagen, a] of Object.entries(resumen)) {
  console.log([imagen, a.lecturas, a.exactas, a.sinAviso, a.sinRespuesta, a.distintas.size, a.segundos.join(", ")].join(" | "));
}

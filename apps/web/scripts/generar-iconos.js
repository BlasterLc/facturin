// Rehace los PNG de public/icons a partir de la mascota del logo. Usa un Chrome o Chromium ya instalado:
//   CHROME=/ruta/a/chrome node scripts/generar-iconos.js
const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

// Misma geometría que components/brand/Logo.tsx y mismos colores que styles/tema.css.
const MASCOTA = `
  <rect x="4" y="35" width="40" height="6" rx="3" fill="#facc15"/>
  <path d="M10 36V22a14 14 0 0 1 28 0v14z" fill="#6d28d9"/>
  <circle cx="19" cy="23" r="4.2" fill="#ffffff"/>
  <circle cx="29" cy="23" r="4.2" fill="#ffffff"/>
  <circle cx="19.8" cy="23.4" r="1.9" fill="#1c1917"/>
  <circle cx="29.8" cy="23.4" r="1.9" fill="#1c1917"/>
  <ellipse cx="11" cy="35" rx="4.5" ry="3.2" fill="#22c55e"/>
  <ellipse cx="37" cy="35" rx="4.5" ry="3.2" fill="#22c55e"/>`;

// El dibujo ocupa de x 4 a 44 y de y 8 a 41; su punto más lejano del centro está a 24,7.
const CENTRO = { x: 24, y: 24.5 };
const ANCHO = 40;
const RADIO = 24.7;

const ICONOS = [
  { nombre: "icono-192.png", lado: 192, escala: (lado) => (lado * 0.8) / ANCHO },
  { nombre: "icono-512.png", lado: 512, escala: (lado) => (lado * 0.8) / ANCHO },
  // Para recorte: todo dentro del círculo central de radio 40 % del lado.
  { nombre: "icono-maskable-512.png", lado: 512, escala: (lado) => (lado * 0.4 * 0.94) / RADIO },
  // iPhone redondea las esquinas por su cuenta.
  { nombre: "icono-apple-180.png", lado: 180, escala: (lado) => (lado * 0.72) / ANCHO },
];

const chrome = process.env.CHROME;
if (!chrome) throw new Error("Indica la ruta de Chrome en la variable CHROME.");

const destino = join(__dirname, "../public/icons");
const temporal = mkdtempSync(join(tmpdir(), "facturin-iconos-"));
try {
  for (const { nombre, lado, escala } of ICONOS) {
    const s = escala(lado);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}">` +
      `<rect width="${lado}" height="${lado}" fill="#ffffff"/>` +
      `<g transform="translate(${lado / 2 - CENTRO.x * s} ${lado / 2 - CENTRO.y * s}) scale(${s})">${MASCOTA}</g></svg>`;
    const origen = join(temporal, "icono.svg");
    writeFileSync(origen, svg);
    execFileSync(chrome, [
      "--headless",
      "--disable-gpu",
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      `--window-size=${lado},${lado}`,
      `--screenshot=${join(destino, nombre)}`,
      `file://${origen}`,
    ], { stdio: "ignore" });
  }
} finally {
  rmSync(temporal, { recursive: true, force: true });
}

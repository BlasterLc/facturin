import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = join(__dirname, "../..");

interface Icono {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

const manifiesto = () => JSON.parse(readFileSync(join(RAIZ, "src/app/manifest.webmanifest"), "utf8"));

/** Ancho y alto declarados en el encabezado de un PNG. */
function medidas(rutaPublica: string): [number, number] {
  const archivo = join(RAIZ, "public", rutaPublica);
  expect(existsSync(archivo)).toBe(true);
  const bytes = readFileSync(archivo);
  expect(bytes.subarray(1, 4).toString("latin1")).toBe("PNG");
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

describe("manifiesto", () => {
  it("el manifiesto abre en /inicio, a pantalla completa y en inglés", () => {
    expect(manifiesto()).toMatchObject({
      name: "Facturín",
      start_url: "/inicio",
      scope: "/",
      display: "standalone",
      lang: "en",
      theme_color: "#ffffff",
      background_color: "#ffffff",
    });
  });

  it("cada ícono existe y mide lo que declara", () => {
    const iconos: Icono[] = manifiesto().icons;
    for (const icono of iconos) {
      const [ancho, alto] = medidas(icono.src);
      expect(`${ancho}x${alto}`).toBe(icono.sizes);
      expect(icono.type).toBe("image/png");
    }
    const resumen = iconos.map((i) => `${i.sizes} ${i.purpose ?? "any"}`).sort();
    expect(resumen).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
  });

  it("el ícono de iPhone mide 180", () => {
    expect(medidas("/icons/icono-apple-180.png")).toEqual([180, 180]);
  });
});

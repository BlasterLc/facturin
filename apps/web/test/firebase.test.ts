import { inicializarFirebase } from "../src/lib/firebase";

describe("inicializarFirebase", () => {
  const variables = Object.keys(process.env).filter((n) => n.startsWith("NEXT_PUBLIC_"));
  const respaldo = Object.fromEntries(variables.map((n) => [n, process.env[n]]));

  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
    for (const n of Object.keys(process.env)) if (n.startsWith("NEXT_PUBLIC_")) delete process.env[n];
    Object.assign(process.env, respaldo);
  });

  test("lanza un error claro fuera del navegador, sin crear nada", () => {
    expect(typeof window).toBe("undefined");
    expect(() => inicializarFirebase()).toThrow("Firebase solo se puede inicializar en el navegador");
  });

  test("en el navegador sin variables de entorno, nombra las que faltan", () => {
    (globalThis as { window?: unknown }).window = globalThis;
    for (const n of variables) delete process.env[n];
    expect(() => inicializarFirebase()).toThrow(
      /Faltan variables de entorno de Firebase: NEXT_PUBLIC_FIREBASE_API_KEY.*NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY/
    );
  });
});

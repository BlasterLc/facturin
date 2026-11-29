import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { getAI, GoogleAIBackend, type AI } from "firebase/ai";
import { vigilarRecaptcha } from "./recaptcha";

let instancia: { app: FirebaseApp; ai: AI } | undefined;

// Next solo reemplaza `process.env.NEXT_PUBLIC_*` en el código del cliente
// cuando cada variable se escribe completa, por eso se leen una por una.
function leerConfiguracion() {
  const valores = {
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
    NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY: process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY
  };
  const faltantes = Object.entries(valores)
    .filter(([, valor]) => !valor)
    .map(([nombre]) => nombre);
  if (faltantes.length > 0) {
    throw new Error(
      `Faltan variables de entorno de Firebase: ${faltantes.join(", ")}. ` +
        "Copia .env.example a apps/web/.env.local y completa los valores."
    );
  }
  return {
    firebase: {
      apiKey: valores.NEXT_PUBLIC_FIREBASE_API_KEY!,
      authDomain: valores.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN!,
      projectId: valores.NEXT_PUBLIC_FIREBASE_PROJECT_ID!,
      storageBucket: valores.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET!,
      messagingSenderId: valores.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
      appId: valores.NEXT_PUBLIC_FIREBASE_APP_ID!,
      measurementId: valores.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID!
    },
    claveRecaptcha: valores.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY!
  };
}

/**
 * Inicializa Firebase, App Check y Firebase AI Logic una sola vez, en el navegador.
 * Debe llamarse desde código de cliente (un efecto o un manejador de eventos), nunca al
 * importar el módulo ni en el servidor: la versión de Node del SDK no crea el adaptador
 * de Chrome y enviaría a la nube las lecturas pedidas en el dispositivo.
 */
export function inicializarFirebase(): { app: FirebaseApp; ai: AI } {
  if (typeof window === "undefined") {
    throw new Error(
      "Firebase solo se puede inicializar en el navegador; llama a inicializarFirebase() desde un componente de cliente."
    );
  }
  if (instancia) return instancia;

  const { firebase, claveRecaptcha } = leerConfiguracion();
  const app = getApps().length > 0 ? getApp() : initializeApp(firebase);

  if (process.env.NODE_ENV !== "production") {
    (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  }
  vigilarRecaptcha(window);
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(claveRecaptcha),
    isTokenAutoRefreshEnabled: true
  });

  const ai = getAI(app, { backend: new GoogleAIBackend() });
  instancia = { app, ai };
  return instancia;
}

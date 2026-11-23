"use client";

import { useCallback, useEffect, useState } from "react";
import { activarIALocal } from "@facturin/core/firebase";
import { inicializarFirebase } from "../lib/firebase";
import { estadoIALocal } from "../lib/estadoIALocal";

// Mismas opciones de sesión que usa el adaptador del núcleo, para que la
// disponibilidad que se muestra sea la misma que verá la lectura local.
const OPCIONES_LOCALES = {
  expectedInputs: [{ type: "text", languages: ["en"] }, { type: "image" }],
  expectedOutputs: [{ type: "text", languages: ["en"] }]
};

declare const LanguageModel: unknown;

interface LanguageModelGlobal {
  availability(opciones: object): Promise<string>;
}

async function leerDisponibilidad(): Promise<string | undefined> {
  if (typeof LanguageModel === "undefined") return undefined;
  try {
    return await (LanguageModel as LanguageModelGlobal).availability(OPCIONES_LOCALES);
  } catch {
    return undefined;
  }
}

export default function Inicio() {
  const [disponibilidad, setDisponibilidad] = useState<string | undefined>(undefined);
  const [consultado, setConsultado] = useState(false);
  const [progreso, setProgreso] = useState<number | null>(null);
  const [errorFirebase, setErrorFirebase] = useState<string | null>(null);
  const [errorActivacion, setErrorActivacion] = useState<string | null>(null);

  const actualizar = useCallback(async () => {
    setDisponibilidad(await leerDisponibilidad());
    setConsultado(true);
  }, []);

  useEffect(() => {
    try {
      inicializarFirebase();
    } catch (e) {
      setErrorFirebase(e instanceof Error ? e.message : String(e));
    }
    void actualizar();
  }, [actualizar]);

  async function activar() {
    setErrorActivacion(null);
    setProgreso(0);
    setDisponibilidad("downloading");
    try {
      await activarIALocal((fraccion) => setProgreso(fraccion));
    } catch (e) {
      setErrorActivacion(e instanceof Error ? e.message : String(e));
    } finally {
      setProgreso(null);
      await actualizar();
    }
  }

  const estado = estadoIALocal(disponibilidad);
  const descargando = estado.estado === "descargando";
  const porcentaje = progreso === null ? null : Math.round(progreso * 100);

  return (
    <main>
      <h1>Facturín</h1>

      <section className="panel" aria-live="polite">
        <h2>IA local</h2>
        {!consultado ? (
          <p>Consultando la IA local…</p>
        ) : (
          <>
            <p>
              {descargando && porcentaje !== null ? `${estado.texto} (${porcentaje} %)` : estado.texto}
            </p>
            {descargando && <progress max={100} value={porcentaje ?? undefined} />}
            {estado.puedeActivar && progreso === null && (
              <button type="button" onClick={activar}>
                Activar IA local
              </button>
            )}
          </>
        )}
        {errorActivacion && <p className="error">{errorActivacion}</p>}
      </section>

      <section className="panel">
        <h2>Documentos procesados</h2>
        <p>🔒 0 en el dispositivo · ☁️ 0 en la nube</p>
      </section>

      {errorFirebase && <p className="error">{errorFirebase}</p>}
    </main>
  );
}

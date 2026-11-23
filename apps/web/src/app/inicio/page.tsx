"use client";

import { useCallback, useEffect, useState } from "react";
import { activarIALocal, disponibilidadIALocal } from "@facturin/core/firebase";
import { inicializarFirebase } from "../../lib/firebase";
import { estadoIALocal } from "../../lib/estadoIALocal";

export default function Inicio() {
  const [disponibilidad, setDisponibilidad] = useState<string | undefined>(undefined);
  const [consultado, setConsultado] = useState(false);
  const [progreso, setProgreso] = useState<number | null>(null);
  const [errorFirebase, setErrorFirebase] = useState<string | null>(null);
  const [errorActivacion, setErrorActivacion] = useState<string | null>(null);

  const actualizar = useCallback(async () => {
    setDisponibilidad(await disponibilidadIALocal());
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

"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ControladorFlujo, EstadoFlujo } from "@facturin/core";
import { obtenerControlador } from "../../lib/controlador";

const ESTADO_INICIAL: EstadoFlujo = { fase: "inicio" };

export default function Prueba() {
  const [controlador, setControlador] = useState<ControladorFlujo | null>(null);
  const [errorInicio, setErrorInicio] = useState<string | null>(null);
  const [imagen, setImagen] = useState<File | null>(null);
  const [tiempos, setTiempos] = useState<string[]>([]);
  const marca = useRef<{ clave: string; t: number } | null>(null);

  useEffect(() => {
    try {
      setControlador(obtenerControlador().controlador);
    } catch (e) {
      setErrorInicio(e instanceof Error ? e.message : String(e));
    }
  }, []);

  const estado = useSyncExternalStore(
    (avisar) => (controlador ? controlador.suscribirse(avisar) : () => {}),
    () => (controlador ? controlador.estado() : ESTADO_INICIAL),
    () => ESTADO_INICIAL
  );

  async function leer(archivo: File) {
    if (!controlador) return;
    setImagen(archivo);
    setTiempos([]);
    await controlador.procesar(archivo);
  }

  useEffect(() => {
    const ahora = performance.now();
    const previa = marca.current;
    const clave = estado.fase === "leyendo" ? `leyendo (${estado.destino})` : estado.fase;
    if (previa && previa.clave !== clave && previa.clave.startsWith("leyendo")) {
      const ms = Math.round(ahora - previa.t);
      setTiempos((t) => [...t, `${previa.clave}: ${ms} ms`]);
    }
    if (!previa || previa.clave !== clave) marca.current = { clave, t: ahora };
  }, [estado]);

  return (
    <main>
      <h1>Prueba de lectura</h1>
      <p>Pantalla provisional para probar Nano y la nube con documentos reales.</p>

      {errorInicio && <p className="error">{errorInicio}</p>}

      <section className="panel">
        <input
          type="file"
          accept="image/jpeg,image/png"
          disabled={!controlador || estado.fase === "leyendo" || estado.fase === "consentimiento"}
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            if (archivo) void leer(archivo);
          }}
        />
        <p>Fase: <strong>{estado.fase}</strong></p>
        {tiempos.length > 0 && (
          <ul>
            {tiempos.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        )}
      </section>

      {estado.fase === "leyendo" && (
        <section className="panel">
          <p>Leyendo en {estado.destino === "dispositivo" ? "🔒 el dispositivo" : "☁️ la nube"}…</p>
          <button type="button" onClick={() => controlador?.cancelar()}>Cancelar</button>
        </section>
      )}

      {estado.fase === "consentimiento" && (
        <section className="panel">
          <p>
            Motivo: <strong>{estado.motivo.tipo}</strong>. ¿Enviar la imagen a la nube (Google, mediante Gemini)?
          </p>
          {estado.motivo.tipo === "lectura-no-cuadra" && (
            <>
              <h3>Lo que leyó el dispositivo</h3>
              <pre>{JSON.stringify(estado.motivo.documento, null, 2)}</pre>
              <h3>Por qué no cuadra</h3>
              <ul>
                {estado.motivo.validacion.errores.map((h, i) => (
                  <li key={i}>{h.mensaje}</li>
                ))}
              </ul>
            </>
          )}
          <button type="button" onClick={() => controlador?.responderConsentimiento(true)}>Enviar a la nube</button>{" "}
          <button type="button" onClick={() => controlador?.responderConsentimiento(false)}>No enviar</button>
        </section>
      )}

      {estado.fase === "revision" && (
        <section className="panel">
          <p>
            Procedencia: <strong>{estado.procedencia}</strong> · lectura: <strong>{estado.lectura}</strong> · cuadra:{" "}
            <strong>{estado.validacion.ok ? "sí" : "no"}</strong>
          </p>
          <h3>Documento</h3>
          <pre>{JSON.stringify(estado.documento, null, 2)}</pre>
          <h3>Validación</h3>
          <pre>{JSON.stringify(estado.validacion, null, 2)}</pre>
          <button type="button" onClick={() => controlador?.reiniciar()}>Descartar</button>
        </section>
      )}

      {estado.fase === "manual" && (
        <section className="panel">
          <p>No se pudo leer y no se envió a la nube.</p>
          <button type="button" onClick={() => controlador?.reiniciar()}>Volver</button>
        </section>
      )}

      {estado.fase === "error" && (
        <section className="panel">
          <p className="error">{estado.mensaje}</p>
          {estado.reintentable && imagen && (
            <button type="button" onClick={() => void leer(imagen)}>Reintentar</button>
          )}{" "}
          <button type="button" onClick={() => controlador?.reiniciar()}>Volver</button>
        </section>
      )}
    </main>
  );
}

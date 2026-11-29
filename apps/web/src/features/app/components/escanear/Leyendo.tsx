"use client";

import { textoHallazgo } from "../../lib/hallazgo";
import { type MotivoEscalamiento } from "@facturin/core";
import { OctagonAlert, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useEnLinea } from "../../hooks/useEnLinea";
import { useIALocal } from "../../hooks/useIALocal";
import { useTextos } from "../../hooks/useTextos";
import { puedeActivarse } from "../../logica/lecturaLocal";
import { textosConsentimiento } from "../../lib/textos";
import { HojaDeEjemplo } from "../FotoDocumento";
import { Contenido, Titulo } from "../Marco";
import { Aviso, Boton, IconoEquipo, IconoNube, PuntoOrigen } from "../ui";

export function PantallaLeyendo({
  destino,
  urlImagen,
  onCancelar,
  enPausa = false,
}: {
  destino: "dispositivo" | "nube";
  urlImagen: string | null;
  onCancelar?: () => void;
  enPausa?: boolean;
}) {
  const { t } = useTextos();
  const enLinea = useEnLinea();
  return (
    <Contenido className="gap-6">
      <Titulo>{t.leyendo.titulo}</Titulo>
      <div className="flex flex-col gap-6 md:flex-row md:gap-8">
        <div className="flex justify-center rounded-xl border border-border bg-paper p-4 md:w-[360px] md:p-6">
          {urlImagen ? (
            <img
              src={urlImagen}
              alt={t.leyendo.fotoAlt}
              className={`h-[300px] w-full rounded-md border border-border bg-canvas object-contain md:h-[400px] ${enPausa ? "" : "animate-pulse"}`}
            />
          ) : (
            <HojaDeEjemplo className="h-[300px] w-[220px] md:h-[400px] md:w-full" />
          )}
        </div>
        <div className="flex flex-col gap-3 md:pt-2" aria-live="polite">
          <span className="flex items-center gap-2 text-sm text-ink2">
            <PuntoOrigen origen={destino} />
            {destino === "dispositivo" ? t.leyendo.enEquipo : t.leyendo.enNube}
          </span>
          <span className="text-[13px] text-ink2">{destino === "dispositivo" ? t.leyendo.tardaEquipo : t.leyendo.tardaNube}</span>
          {destino === "nube" && !enLinea && <Aviso tipo="advertencia">{t.pwa.sinConexion}</Aviso>}
          {onCancelar && !enPausa && (
            <Boton onClick={onCancelar} className="self-start">
              {t.comun.cancelar}
            </Boton>
          )}
        </div>
      </div>
    </Contenido>
  );
}

/**
 * Permiso para enviar la foto a la nube. Ningún botón es el predeterminado: al abrir,
 * el foco queda en el título. Cerrar (Escape, la X o tocar fuera) no envía nada.
 */
export function DialogoNube({
  motivo,
  onResponder,
  onCerrar,
  onActivada,
}: {
  motivo: MotivoEscalamiento;
  onResponder: (acepta: boolean) => void;
  onCerrar: () => void;
  /** Se pidió activar la lectura en el equipo: se cierra sin enviar nada. */
  onActivada: () => void;
}) {
  const { t, idioma } = useTextos();
  const { resumen, activar } = useIALocal();
  const estadoLocal = resumen?.estado ?? null;
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const textos = textosConsentimiento(motivo, t, estadoLocal);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (!d.open) d.showModal();
    titulo.current?.focus();
    return () => d.close();
  }, []);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="titulo-permiso"
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
      className="bg-canvas fixed inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-2xl shadow-hoja backdrop:bg-scrim md:inset-0 md:m-auto md:h-fit md:max-w-[520px] md:rounded-2xl"
    >
      <div className="flex flex-col gap-4 px-4 pt-3 pb-6 md:gap-5 md:p-6">
        <div aria-hidden="true" className="h-1 w-9 self-center rounded-full bg-border-strong md:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-2">
            <h2
              id="titulo-permiso"
              ref={titulo}
              tabIndex={-1}
              className="text-xl leading-tight font-medium tracking-[-0.005em] outline-none md:text-2xl"
            >
              {textos.titulo}
            </h2>
            <p className="text-base text-pretty text-ink2 md:text-sm">{textos.cuerpo}</p>
          </div>
          <button
            type="button"
            aria-label={t.leyendo.cerrarSinEnviar}
            onClick={onCerrar}
            className="-mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-ink2 hover:bg-paper"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {motivo.tipo === "lectura-no-cuadra" && motivo.validacion.errores.length > 0 && (
          <ul className="flex flex-col rounded-xl border border-border bg-canvas">
            {motivo.validacion.errores.map((h, i) => (
              <li key={i} className="flex items-start gap-2 border-b border-border px-4 py-3 text-sm text-urgent last:border-b-0">
                <OctagonAlert size={16} aria-hidden="true" className="mt-[3px]" />
                {textoHallazgo(h, idioma)}
              </li>
            ))}
          </ul>
        )}

        <dl className="flex flex-col rounded-xl border border-border bg-canvas md:grid md:grid-cols-2 md:gap-4 md:border-0 md:bg-transparent">
          <div className="flex gap-3 border-b border-border px-4 py-3 md:flex-col md:gap-0.5 md:border-0 md:p-0">
            <dt className="w-[92px] shrink-0 text-[13px] text-ink2 md:w-auto">{t.leyendo.queSeEnvia}</dt>
            <dd className="text-sm">{t.leyendo.laFoto}</dd>
          </div>
          <div className="flex gap-3 px-4 py-3 md:flex-col md:gap-0.5 md:p-0">
            <dt className="w-[92px] shrink-0 text-[13px] text-ink2 md:w-auto">{t.leyendo.aQuien}</dt>
            <dd className="text-sm">{t.leyendo.aGoogle}</dd>
          </div>
        </dl>

        <div className="flex flex-col gap-3">
          <div className="grid gap-3 md:grid-cols-2">
            <Boton tamano="grande" className="md:!h-11" onClick={() => onResponder(true)}>
              <IconoNube />
              {t.leyendo.analizarNube}
            </Boton>
            <Boton tamano="grande" className="md:!h-11" onClick={() => onResponder(false)}>
              <IconoEquipo />
              {t.leyendo.dejarEquipo}
            </Boton>
          </div>
          {motivo.tipo === "sin-ia-local" && puedeActivarse(estadoLocal) && (
            <Boton
              tamano="grande"
              variante="acento"
              className="md:!h-11"
              onClick={() => {
                void activar();
                onActivada();
              }}
            >
              <IconoEquipo />
              {t.inicio.activarLocal}
            </Boton>
          )}
          <p className="text-center text-xs tracking-[0.01em] text-ink2 md:text-left">{textos.pie}</p>
        </div>
      </div>
    </dialog>
  );
}

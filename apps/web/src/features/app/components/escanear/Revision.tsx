"use client";

import { validarDocumento, type DocumentoExtraido, type EstadoFlujo } from "@facturin/core";
import { ChevronLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { estadoValidacion, resumenRevision, textoHallazgo } from "../../lib/formato";
import { FotoDocumento } from "../FotoDocumento";
import { FormularioDocumento } from "../FormularioDocumento";
import { Aviso, Boton, Estado, IconoNube, Origen } from "../ui";

type EstadoRevision = Extract<EstadoFlujo, { fase: "revision" }>;

export function PantallaRevision({
  estado,
  urlImagen,
  onGuardar,
  onDescartar,
  onAnalizarEnNube,
}: {
  estado: EstadoRevision;
  urlImagen: string | null;
  onGuardar: (documento: DocumentoExtraido) => Promise<unknown>;
  onDescartar: (editado: boolean) => void;
  onAnalizarEnNube: ((editado: boolean) => void) | null;
}) {
  const [documento, setDocumento] = useState(estado.documento);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);
  const validacion = useMemo(() => validarDocumento(documento), [documento]);
  const editado = documento !== estado.documento;
  const manual = estado.lectura === "manual";
  const mostrarHallazgos = !manual || editado;
  const visible = mostrarHallazgos ? validacion : { ok: true, errores: [], advertencias: [], sugerencias: [] };
  const tieneHallazgos = validacion.errores.length + validacion.advertencias.length > 0;

  async function guardar() {
    setGuardando(true);
    setErrorGuardar(null);
    try {
      await onGuardar(documento);
    } catch (e) {
      setErrorGuardar(e instanceof Error ? e.message : "No se pudo guardar el documento.");
      setGuardando(false);
    }
  }

  const botonGuardar = (clase: string, tamano: "normal" | "grande") => (
    <Boton variante="primario" tamano={tamano} disabled={guardando} onClick={() => void guardar()} className={clase}>
      {guardando ? "Guardando…" : "Guardar"}
    </Boton>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pt-2 pb-40 md:px-12 md:pt-8 md:pb-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 md:gap-3">
          <button
            type="button"
            aria-label="Volver al inicio"
            onClick={() => onDescartar(editado)}
            className="-ml-3 flex size-11 items-center justify-center rounded-lg text-ink md:ml-0 md:size-10 md:border md:border-border-strong"
          >
            <ChevronLeft size={24} aria-hidden="true" className="md:size-5" />
          </button>
          <h1 className="text-2xl leading-tight font-medium tracking-[-0.01em] md:font-display md:text-[40px] md:leading-[1.05] md:tracking-[-0.02em]">
            {manual ? "Escribir documento" : "Revisar documento"}
          </h1>
          <span className="ml-2 hidden md:inline-flex">
            <Origen origen={estado.procedencia} leido />
          </span>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <Boton variante="fantasma" onClick={() => onDescartar(editado)}>
            Descartar
          </Boton>
          {botonGuardar("px-6", "normal")}
        </div>
      </header>

      <div className="-mt-2 md:hidden">
        <Origen origen={estado.procedencia} leido />
      </div>

      {errorGuardar && (
        <Aviso tipo="error">
          {errorGuardar} Tus datos siguen aquí: puedes intentar guardar de nuevo.
        </Aviso>
      )}

      {manual && !editado ? (
        <p className="text-base text-ink2 md:text-sm">Escribe los datos tal como aparecen en el documento. Te avisamos si algo no cuadra.</p>
      ) : (
        <section
          aria-labelledby="titulo-estado"
          aria-live="polite"
          className="flex flex-col gap-3 rounded-xl border border-border p-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-4 md:p-5"
        >
          <div className="flex max-w-[760px] flex-col gap-2">
            <span className="self-start">
              <Estado estado={estadoValidacion(validacion)} grande />
            </span>
            <h2 id="titulo-estado" className="text-xl leading-tight font-medium tracking-[-0.005em]">
              {resumenRevision(validacion)}
            </h2>
            <p className="text-base text-pretty text-ink2 md:text-sm">
              {validacion.errores[0]
                ? `${textoHallazgo(validacion.errores[0])} ${onAnalizarEnNube ? "Corrige el monto o pide un análisis más preciso en la nube." : "Corrígelo antes de guardar."}`
                : tieneHallazgos
                  ? "Los montos cuadran, pero hay detalles que conviene mirar."
                  : "Cuadra no quiere decir que esté todo bien: revisa los datos antes de guardar."}
            </p>
          </div>
          {onAnalizarEnNube && (
            <Boton onClick={() => onAnalizarEnNube(editado)}>
              <IconoNube />
              Analizar en la nube
            </Boton>
          )}
        </section>
      )}

      <div className="flex flex-col gap-6 md:flex-row md:flex-wrap md:items-start md:gap-8">
        {urlImagen && <FotoDocumento url={urlImagen} className="md:max-w-[420px] md:flex-[1_1_360px]" />}
        <div className="min-w-0 md:flex-[999_1_560px]">
          <FormularioDocumento documento={documento} onCambiar={setDocumento} validacion={visible} />
        </div>
      </div>

      <div className="vidrio fixed inset-x-0 bottom-0 z-20 flex flex-col gap-1 px-4 pt-3 pb-4 shadow-vidrio md:hidden">
        {botonGuardar("", "grande")}
        <Boton variante="fantasma" onClick={() => onDescartar(editado)}>
          Descartar
        </Boton>
      </div>
    </div>
  );
}

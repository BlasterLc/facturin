"use client";

import { textoHallazgo } from "../../lib/hallazgo";
import { validarDocumento, type DocumentoExtraido, type EstadoFlujo } from "@facturin/core";
import { ChevronLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { useTextos } from "../../hooks/useTextos";
import { estadoValidacion, resumenRevision } from "../../lib/formato";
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
  const { t, idioma } = useTextos();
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
    } catch {
      setErrorGuardar(t.revision.errorGuardar);
      setGuardando(false);
    }
  }

  const botonGuardar = (clase: string, tamano: "normal" | "grande") => (
    <Boton variante="primario" tamano={tamano} disabled={guardando} onClick={() => void guardar()} className={clase}>
      {guardando ? t.comun.guardando : t.revision.guardar}
    </Boton>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1200px] min-w-0 flex-col gap-6 px-4 pt-2 pb-40 md:px-12 md:pt-8 md:pb-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-1 md:gap-3">
          <button
            type="button"
            aria-label={t.comun.volverInicio}
            onClick={() => onDescartar(editado)}
            className="-ml-3 flex size-11 shrink-0 items-center justify-center rounded-lg text-ink md:ml-0 md:size-10 md:border md:border-border-strong"
          >
            <ChevronLeft size={24} aria-hidden="true" className="md:size-5" />
          </button>
          <h1 className="text-2xl leading-tight font-medium tracking-[-0.01em] md:font-display md:text-[40px] md:leading-[1.05] md:tracking-[-0.02em]">
            {manual ? t.revision.escribir : t.revision.revisar}
          </h1>
          <span className="ml-2 hidden md:inline-flex">
            <Origen origen={estado.procedencia} leido />
          </span>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <Boton variante="fantasma" onClick={() => onDescartar(editado)}>
            {t.revision.descartar}
          </Boton>
          {botonGuardar("px-6", "normal")}
        </div>
      </header>

      <div className="-mt-2 md:hidden">
        <Origen origen={estado.procedencia} leido />
      </div>

      {estado.falloNube && (
        <Aviso tipo="advertencia">
          {estado.falloNube === "LECTURA_SIN_CUPO" ? t.revision.sinCupoNube : t.revision.falloNube}
        </Aviso>
      )}

      {errorGuardar && (
        <Aviso tipo="error">
          {errorGuardar} {t.revision.tusDatos}
        </Aviso>
      )}

      {manual && !editado ? (
        <p className="text-base text-ink2 md:text-sm">{t.revision.ayudaManual}</p>
      ) : (
        <section
          aria-labelledby="titulo-estado"
          aria-live="polite"
          className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-4 md:p-5"
        >
          <div className="flex max-w-[760px] min-w-0 flex-col gap-2">
            <span className="self-start">
              <Estado estado={estadoValidacion(validacion)} grande />
            </span>
            <h2 id="titulo-estado" className="text-xl leading-tight font-medium tracking-[-0.005em]">
              {resumenRevision(validacion, t)}
            </h2>
            <p className="text-base text-pretty text-ink2 md:text-sm">
              {validacion.errores[0]
                ? `${textoHallazgo(validacion.errores[0], idioma)} ${onAnalizarEnNube ? t.revision.corrigeMonto : t.revision.corrigeAntes}`
                : tieneHallazgos
                  ? t.revision.cuadranConDetalles
                  : t.revision.cuadraNoBasta}
            </p>
          </div>
          {onAnalizarEnNube && (
            <Boton onClick={() => onAnalizarEnNube(editado)}>
              <IconoNube />
              {t.leyendo.analizarNube}
            </Boton>
          )}
        </section>
      )}

      <div
        className={`flex min-w-0 flex-col gap-6 md:items-start md:gap-8 ${urlImagen ? "lg:grid lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start" : ""}`}
      >
        {urlImagen && <FotoDocumento url={urlImagen} className="md:min-w-0" />}
        <div className="min-w-0">
          <FormularioDocumento documento={documento} onCambiar={setDocumento} validacion={visible} />
        </div>
      </div>

      <div className="bg-canvas fixed inset-x-0 bottom-0 z-20 flex flex-col gap-1 px-4 pt-3 pb-4 shadow-vidrio md:hidden">
        {botonGuardar("", "grande")}
        <Boton variante="fantasma" onClick={() => onDescartar(editado)}>
          {t.revision.descartar}
        </Boton>
      </div>
    </div>
  );
}

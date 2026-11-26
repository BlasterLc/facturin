"use client";

import { CalendarDays, Check, ChevronRight, Copy, LoaderCircle, OctagonAlert, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useResultadoGuardado } from "../../hooks/useResultadoGuardado";
import { useTextos } from "../../hooks/useTextos";
import { fecha } from "../../lib/formato";
import { RUTA_HISTORIAL } from "../../rutas";
import { Contenido, Titulo } from "../Marco";
import { Boton, clasesBoton } from "../ui";
import { TarjetaAlza } from "./TarjetaAlza";

function llenar(plantilla: string, datos: Record<string, string | number>): string {
  return plantilla.replace(/\{(\w+)\}/g, (m, k: string) => (k in datos ? String(datos[k]) : m));
}

function Vacio({ icono, titulo, children }: { icono: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-paper px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-border bg-canvas text-ink2">{icono}</span>
      <h2 className="text-xl leading-snug font-medium tracking-[-0.005em] text-balance">{titulo}</h2>
      <p className="text-[15px] leading-normal text-pretty text-ink2">{children}</p>
    </div>
  );
}

function Fallo({ texto, onReintentar }: { texto: string; onReintentar?: () => void }) {
  const { t } = useTextos();
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-urgent-line/40 bg-urgent-soft p-4 text-urgent">
      <OctagonAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="flex flex-col gap-2">
        <span className="text-sm leading-normal">{texto}</span>
        {onReintentar && (
          <Boton variante="secundario" className="self-start border-urgent bg-canvas text-urgent" onClick={onReintentar}>
            <RefreshCw size={18} aria-hidden="true" />
            {t.comun.reintentar}
          </Boton>
        )}
      </div>
    </div>
  );
}

/** Lo que cambió en la factura recién guardada: alzas de costo, margen y aviso de repetida. */
export function ResultadoGuardado({
  id,
  paso,
  onSeguir,
}: {
  id: string;
  paso?: { actual: number; total: number };
  onSeguir: () => void;
}) {
  const { t } = useTextos();
  const { resultado, cargando, noEncontrado, falloCargar, recargar, guardarPrecio, guardando, falloGuardar } =
    useResultadoGuardado(id);
  const [ignoradas, setIgnoradas] = useState<Record<string, boolean>>({});

  const documento = resultado?.registro.documento;
  const proveedor = documento?.emisor ?? t.resultado.sinProveedor;
  const alertas = resultado?.alertas ?? [];
  const hayVisibles = alertas.some((a) => !ignoradas[a.clave]);
  const repetida = resultado?.repetida ?? null;
  const listo = !cargando && !noEncontrado && !falloCargar;

  const botonSeguir = (clases: string) => (
    <button type="button" onClick={onSeguir} className={clases}>
      {t.resultado.seguir}
      <ChevronRight size={20} aria-hidden="true" />
    </button>
  );

  return (
    <Contenido className="gap-5 pb-44 md:gap-6 md:pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          {paso && (
            <span className="num text-[13px] text-ink2">{llenar(t.resultado.paso, { actual: paso.actual, total: paso.total })}</span>
          )}
          <Titulo>{t.resultado.titulo}</Titulo>
          {documento && (
            <p className="text-[15px] leading-normal text-ink2">
              {proveedor}
              {documento.folio && (
                <>
                  {" · "}
                  {t.resultado.factura} <span className="font-mono text-[13px]">N° {documento.folio}</span>
                </>
              )}
            </p>
          )}
        </div>
        {listo && botonSeguir(`${clasesBoton("primario", "normal")} hidden bg-accent px-6 hover:bg-accent-strong md:inline-flex`)}
      </div>

      {repetida && (
        <div role="note" className="flex gap-3 rounded-xl bg-attn-soft p-4 text-attn">
          <Copy size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="flex flex-col gap-1.5">
            <strong className="text-[15px] leading-snug font-semibold">{t.resultado.repetidaTitulo}</strong>
            <span className="text-sm leading-normal">
              {llenar(repetida.regla === "mismo-folio" ? t.resultado.repetidaMismoFolio : t.resultado.repetidaMismoTotal, {
                folio: repetida.folio ?? "",
                fecha: fecha(repetida.fecha),
              })}
            </span>
            <Link href={RUTA_HISTORIAL} className="self-start text-sm font-medium underline">
              {t.resultado.verHistorial}
            </Link>
          </div>
        </div>
      )}

      {falloCargar && <Fallo texto={t.comun.errorCargar} onReintentar={recargar} />}

      {!falloCargar && cargando && (
        <div aria-busy="true" className="flex flex-col gap-3">
          <p role="status" className="flex items-center gap-2 text-sm text-ink2">
            <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />
            {t.resultado.comparando}
          </p>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2.5 rounded-xl border border-border bg-canvas p-4">
              <div className="h-3.5 w-[55%] rounded-lg bg-border" />
              <div className="h-2.5 w-4/5 rounded-lg bg-border" />
              <div className="h-[140px] w-full rounded-lg bg-border" />
            </div>
          ))}
        </div>
      )}

      {!falloCargar && !cargando && noEncontrado && <Fallo texto={t.comun.noEncontrado} />}

      {resultado && !falloCargar && (
        <>
          {alertas.length > 0 && (
            <section aria-labelledby="alzas" className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <h2 id="alzas" className="text-xl leading-snug font-medium tracking-[-0.005em]">
                  {t.resultado.tituloAlzas}
                </h2>
                <p className="text-sm leading-normal text-pretty text-ink2">{t.resultado.ayudaAlzas}</p>
              </div>
              {!hayVisibles && <p className="rounded-xl bg-paper p-4 text-sm leading-normal text-ink2">{t.resultado.todasIgnoradas}</p>}
              <div className="grid items-start gap-3 md:grid-cols-[repeat(auto-fill,minmax(min(340px,100%),1fr))] md:gap-4">
                {alertas.map((a) => (
                  <TarjetaAlza
                    key={a.clave}
                    alerta={a}
                    ignorada={!!ignoradas[a.clave]}
                    onIgnorar={() => setIgnoradas((p) => ({ ...p, [a.clave]: true }))}
                    onGuardarPrecio={(precio) => guardarPrecio(a.clave, precio)}
                    guardando={guardando}
                    falloGuardar={falloGuardar}
                  />
                ))}
              </div>
            </section>
          )}

          {alertas.length === 0 && resultado.primeraDelProveedor && (
            <Vacio icono={<CalendarDays size={24} aria-hidden="true" />} titulo={t.resultado.primeraTitulo}>
              {llenar(t.resultado.primeraTexto, { proveedor })}
            </Vacio>
          )}
          {alertas.length === 0 && !resultado.primeraDelProveedor && (
            <Vacio icono={<Check size={24} aria-hidden="true" />} titulo={t.resultado.sinAlzasTitulo}>
              {llenar(t.resultado.sinAlzasTexto, { proveedor })}
            </Vacio>
          )}

          <p className="hidden text-[13px] leading-normal text-ink2 md:block">{t.resultado.volverAlzas}</p>
        </>
      )}

      {listo && (
        <div className="vidrio fixed inset-x-0 bottom-0 z-10 flex flex-col gap-1 px-4 pt-3 pb-4 shadow-vidrio md:hidden">
          {botonSeguir(`${clasesBoton("primario", "grande")} bg-accent hover:bg-accent-strong`)}
          <p className="mt-1 text-center text-xs leading-normal text-ink2">{t.resultado.volverAlzas}</p>
        </div>
      )}
    </Contenido>
  );
}

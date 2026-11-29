"use client";

import type { OrigenRegistro } from "@facturin/core";
import { Camera, ChevronRight, CreditCard, FileText, Package, Pencil, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";
import { useAvisos } from "../../hooks/useAvisos";
import { useEnLinea } from "../../hooks/useEnLinea";
import { useIALocal } from "../../hooks/useIALocal";
import { useTextos } from "../../hooks/useTextos";
import { pesos } from "../../lib/formato";
import { faltaInternetParaLeer } from "../../logica/sinConexion";
import { RUTA_HISTORIAL, RUTA_PAGOS } from "../../rutas";
import { Contenido, Titulo } from "../Marco";
import { Aviso, Boton, Contadores, IconoEquipo, IconoNube, Tarjeta } from "../ui";
import { Instalar } from "./Instalar";

export function PantallaInicio({
  onArchivo,
  onManual,
  conteo,
  aviso,
  listo,
}: {
  onArchivo: (archivo: File) => void;
  onManual: () => void;
  conteo: Record<OrigenRegistro, number> | null;
  aviso: string | null;
  listo: boolean;
}) {
  const { t } = useTextos();
  const entradaArchivo = useRef<HTMLInputElement>(null);
  const entradaCamara = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const ia = useIALocal();
  const enLinea = useEnLinea();

  const elegir = (archivo: File | undefined) => {
    if (archivo) onArchivo(archivo);
  };

  const soltar = (e: DragEvent) => {
    e.preventDefault();
    setArrastrando(false);
    if (listo) elegir(e.dataTransfer.files[0]);
  };

  return (
    <Contenido className="gap-6 md:gap-8">
      <div className="flex flex-col gap-2">
        <Titulo>{t.inicio.titulo}</Titulo>
        <p className="text-base text-ink2 md:text-sm">
          <span className="md:hidden">{t.inicio.ayudaMovil}</span>
          <span className="hidden md:inline">{t.inicio.ayudaEscritorio}</span>
        </p>
      </div>

      {aviso && <Aviso tipo="error">{aviso}</Aviso>}
      <div role="status" className="empty:hidden">
        {faltaInternetParaLeer(enLinea, ia.resumen?.estado ?? null) && <Aviso tipo="advertencia">{t.pwa.sinConexion}</Aviso>}
      </div>

      <input
        ref={entradaArchivo}
        type="file"
        accept="image/jpeg,image/png"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          elegir(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={entradaCamara}
        type="file"
        accept="image/jpeg,image/png"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          elegir(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <div className="flex flex-col gap-3 md:hidden">
        <Boton variante="primario" tamano="grande" disabled={!listo} onClick={() => entradaCamara.current?.click()}>
          <Camera size={20} aria-hidden="true" />
          {t.inicio.sacarFoto}
        </Boton>
        <Boton disabled={!listo} onClick={() => entradaArchivo.current?.click()}>
          <Upload size={20} aria-hidden="true" />
          {t.inicio.subirArchivo}
        </Boton>
        <p className="text-xs tracking-[0.01em] text-muted">{t.inicio.consejoMovil}</p>
      </div>

      <AvisosInicio />

      <div className="grid items-start gap-3 md:grid-cols-[repeat(auto-fit,minmax(320px,1fr))] md:gap-6">
        <section
          aria-label={t.inicio.seccionSubir}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={soltar}
          className={`hidden min-h-[360px] flex-col items-center justify-center gap-4 rounded-2xl border border-dashed p-8 text-center transition-colors md:flex ${
            arrastrando ? "border-accent bg-accent-soft" : "border-border-control bg-paper"
          }`}
        >
          <FileText size={32} aria-hidden="true" className="text-ink2" />
          <div className="flex flex-col gap-1">
            <h2 className="text-xl leading-tight font-medium tracking-[-0.005em]">{t.inicio.arrastra}</h2>
            <p className="text-sm text-ink2">{t.inicio.oElige}</p>
          </div>
          <Boton variante="primario" tamano="grande" disabled={!listo} onClick={() => entradaArchivo.current?.click()}>
            <Upload size={20} aria-hidden="true" />
            {t.inicio.subirArchivo}
          </Boton>
          <p className="max-w-[360px] text-xs tracking-[0.01em] text-ink2">{t.inicio.consejoEscritorio}</p>
        </section>

        <div className="flex flex-col gap-3 md:gap-4">
          <Tarjeta className="p-4 md:p-5">
            <Contadores conteo={conteo} titulo={t.inicio.documentosLeidos} />
          </Tarjeta>
          <PanelIALocal ia={ia} />
          <Instalar />
          <button
            type="button"
            onClick={onManual}
            disabled={!listo}
            className="inline-flex h-11 items-center gap-2 self-start rounded-lg px-1 text-[15px] font-medium text-ink2 hover:text-accent disabled:opacity-50 md:h-9 md:text-sm"
          >
            <Pencil size={16} aria-hidden="true" />
            {t.comun.escribirAMano}
          </button>
        </div>
      </div>
    </Contenido>
  );
}

/** Las dos tarjetas de aviso solo aparecen con cifra mayor que cero; si no hay datos, no muestran nada. */
function AvisosInicio() {
  const { avisos } = useAvisos();
  const { t } = useTextos();
  if (!avisos || (avisos.porRecibir === 0 && avisos.pagosUrgentes === 0)) return null;

  const claseTarjeta =
    "flex min-h-16 items-center gap-3 rounded-xl border border-border bg-canvas px-4 py-3 text-ink no-underline hover:bg-paper";

  return (
    <div className="grid gap-3 md:grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] md:gap-4">
      {avisos.porRecibir > 0 && (
        <Link href={RUTA_HISTORIAL} className={claseTarjeta}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">
            <Package size={20} aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-grow flex-col gap-0.5">
            <span className="text-[15px] leading-snug font-medium">{t.avisos.porRecibir(avisos.porRecibir)}</span>
            <span className="text-[13px] leading-snug text-ink2">{t.avisos.cuentaAntesDeFirmar}</span>
          </span>
          <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-ink2" />
        </Link>
      )}
      {avisos.pagosUrgentes > 0 && (
        <Link href={RUTA_PAGOS} className={claseTarjeta}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-urgent-soft text-urgent">
            <CreditCard size={20} aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-grow flex-col gap-0.5">
            <span className="text-[15px] leading-snug font-medium">{t.avisos.pagosUrgentes(avisos.pagosUrgentes)}</span>
            <span className="text-[13px] leading-snug text-ink2">
              {t.avisos.detallePagos(avisos.vencidas, pesos(avisos.totalUrgente))}
            </span>
          </span>
          <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-ink2" />
        </Link>
      )}
    </div>
  );
}

function PanelIALocal({ ia }: { ia: ReturnType<typeof useIALocal> }) {
  const { t } = useTextos();
  // El aviso de activación de la IA local (`error`) queda en español: es una excepción documentada (guía 11.8).
  const { resumen, porcentaje, error, activar } = ia;

  if (!resumen) {
    return (
      <Tarjeta className="p-4 text-sm text-ink2 md:p-5" aria-live="polite">
        {t.inicio.revisandoEquipo}
      </Tarjeta>
    );
  }

  if (resumen.estado === "no-disponible" || resumen.estado === "no-soportado") {
    return (
      <section className="flex gap-3 rounded-xl border border-border bg-paper p-4 md:p-5">
        <span className="mt-0.5 text-ink2">
          <IconoNube />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[15px] leading-snug font-medium md:text-base">{t.inicio.nubeTitulo}</h2>
          <p className="text-sm text-ink2">{t.inicio.nubeSinLocal}</p>
        </div>
      </section>
    );
  }

  const activa = resumen.estado === "activa";
  const descargando = resumen.estado === "descargando";
  return (
    <Tarjeta className="flex flex-col gap-3 p-4 md:p-5">
      <div className="flex items-center gap-2 text-ink2">
        <IconoEquipo />
        <h2 className="text-base leading-tight font-medium text-ink">{activa ? t.inicio.localActiva : t.inicio.local}</h2>
      </div>
      <p className="text-sm text-ink2" aria-live="polite">
        {activa
          ? t.inicio.localActivaTexto
          : descargando
            ? t.inicio.descargando(porcentaje)
            : t.inicio.localFalta}
      </p>
      {descargando && <progress max={100} value={porcentaje ?? undefined} className="h-2 w-full accent-accent" aria-label={t.inicio.progresoModelo} />}
      {resumen.puedeActivar && porcentaje === null && (
        <Boton onClick={() => void activar()} className="self-start">
          {descargando ? t.inicio.seguirDescargando : t.inicio.activarLocal}
        </Boton>
      )}
      {!activa && <p className="text-xs tracking-[0.01em] text-ink2">{t.inicio.nubeMientras}</p>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </Tarjeta>
  );
}

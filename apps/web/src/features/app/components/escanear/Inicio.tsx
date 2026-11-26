"use client";

import type { OrigenRegistro } from "@facturin/core";
import { Camera, ChevronRight, CreditCard, FileText, Package, Pencil, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";
import { Marca } from "../../../../components/brand/Logo";
import { useAvisos } from "../../hooks/useAvisos";
import { useIALocal } from "../../hooks/useIALocal";
import { useTextos } from "../../hooks/useTextos";
import { pesos } from "../../lib/formato";
import { RUTA_HISTORIAL, RUTA_PAGOS } from "../../rutas";
import { Contenido, Titulo } from "../Marco";
import { Aviso, Boton, Contadores, IconoEquipo, IconoNube, Tarjeta } from "../ui";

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
  const entradaArchivo = useRef<HTMLInputElement>(null);
  const entradaCamara = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);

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
      <div className="md:hidden">
        <Marca tamanoTexto="text-xl" />
      </div>

      <div className="flex flex-col gap-2">
        <Titulo>Escanea una factura o boleta</Titulo>
        <p className="text-base text-ink2 md:text-sm">
          <span className="md:hidden">Sácale una foto y revisa los datos antes de guardar.</span>
          <span className="hidden md:inline">Sube la foto, revisa los datos y guarda. Si algo no cuadra, te lo mostramos con la cifra.</span>
        </p>
      </div>

      {aviso && <Aviso tipo="error">{aviso}</Aviso>}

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
          Sacar foto
        </Boton>
        <Boton disabled={!listo} onClick={() => entradaArchivo.current?.click()}>
          <Upload size={20} aria-hidden="true" />
          Subir archivo
        </Boton>
        <p className="text-xs tracking-[0.01em] text-muted">Acércate, con buena luz y de frente. Se aceptan fotos JPG y PNG.</p>
      </div>

      <AvisosInicio />

      <div className="grid items-start gap-3 md:grid-cols-[repeat(auto-fit,minmax(320px,1fr))] md:gap-6">
        <section
          aria-label="Subir documento"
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
            <h2 className="text-xl leading-tight font-medium tracking-[-0.005em]">Arrastra la foto aquí</h2>
            <p className="text-sm text-ink2">o elige un archivo JPG o PNG de tu computador</p>
          </div>
          <Boton variante="primario" tamano="grande" disabled={!listo} onClick={() => entradaArchivo.current?.click()}>
            <Upload size={20} aria-hidden="true" />
            Subir archivo
          </Boton>
          <p className="max-w-[360px] text-xs tracking-[0.01em] text-ink2">
            Para que se lea bien: que el documento ocupe toda la imagen, con buena luz y de frente.
          </p>
        </section>

        <div className="flex flex-col gap-3 md:gap-4">
          <Tarjeta className="p-4 md:p-5">
            <Contadores conteo={conteo} titulo="Documentos leídos" />
          </Tarjeta>
          <PanelIALocal />
          <button
            type="button"
            onClick={onManual}
            disabled={!listo}
            className="inline-flex h-11 items-center gap-2 self-start rounded-lg px-1 text-[15px] font-medium text-ink2 hover:text-accent disabled:opacity-50 md:h-9 md:text-sm"
          >
            <Pencil size={16} aria-hidden="true" />
            Escribir los datos a mano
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

function PanelIALocal() {
  const { resumen, porcentaje, error, activar } = useIALocal();

  if (!resumen) {
    return (
      <Tarjeta className="p-4 text-sm text-ink2 md:p-5" aria-live="polite">
        Revisando si este equipo puede leer documentos…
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
          <h2 className="text-[15px] leading-snug font-medium md:text-base">Lectura en la nube, con tu permiso</h2>
          <p className="text-sm text-ink2">Este equipo no puede leer en local. Antes de enviar una foto, siempre te preguntamos.</p>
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
        <h2 className="text-base leading-tight font-medium text-ink">{activa ? "Lectura en tu equipo activa" : "Lectura en tu equipo"}</h2>
      </div>
      <p className="text-sm text-ink2" aria-live="polite">
        {activa
          ? "Este equipo lee las facturas sin enviarlas a ningún lado."
          : descargando
            ? `Descargando el modelo${porcentaje !== null ? ` (${porcentaje} %)` : ""}. Puedes seguir usando Facturín mientras tanto.`
            : "Este computador puede leer facturas sin enviarlas a ningún lado, pero falta activarlo. La primera vez descarga un modelo y puede tardar unos minutos."}
      </p>
      {descargando && (
        <progress max={100} value={porcentaje ?? undefined} className="h-2 w-full accent-accent" aria-label="Descarga del modelo" />
      )}
      {resumen.puedeActivar && porcentaje === null && (
        <Boton onClick={() => void activar()} className="self-start">
          {descargando ? "Seguir descargando" : "Activar lectura en tu equipo"}
        </Boton>
      )}
      {!activa && (
        <p className="text-xs tracking-[0.01em] text-ink2">Mientras no esté activa, los documentos se leen en la nube, siempre con tu permiso.</p>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </Tarjeta>
  );
}

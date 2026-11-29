"use client";

import { fechaLocal, type RegistroDocumento } from "@facturin/core";
import { CircleCheck, FileText, OctagonAlert, Pencil } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useIALocal } from "../../hooks/useIALocal";
import { useTextos } from "../../hooks/useTextos";
import { puedeActivarse, textoNoLeido } from "../../logica/lecturaLocal";
import { fecha, pesos } from "../../lib/formato";
import { textoTipo } from "../../lib/textos";
import { rutaDetalle, RUTA_HISTORIAL } from "../../rutas";
import { Contenido } from "../Marco";
import { Boton, clasesBoton, Origen } from "../ui";

function Cierre({ icono, titulo, children, acciones }: { icono: ReactNode; titulo: string; children: ReactNode; acciones: ReactNode }) {
  return (
    <Contenido className="gap-6">
      <section aria-labelledby="titulo-cierre" className="flex max-w-[560px] flex-col gap-6 md:pt-8">
        {icono}
        <div className="flex flex-col gap-2">
          <h1 id="titulo-cierre" className="font-display text-[32px] leading-[1.1] font-medium tracking-[-0.02em] md:text-[40px]">
            {titulo}
          </h1>
          <div className="text-base text-ink2 md:text-sm">{children}</div>
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap">{acciones}</div>
      </section>
    </Contenido>
  );
}

export function PantallaNoLeido({ onManual, onVolver }: { onManual: () => void; onVolver: () => void }) {
  const { t } = useTextos();
  const { resumen, activar } = useIALocal();
  const estadoLocal = resumen?.estado ?? null;
  return (
    <Cierre
      icono={<FileText size={40} aria-hidden="true" className="text-ink2" />}
      titulo={t.cierres.noLeidoTitulo}
      acciones={
        <>
          <Boton variante="primario" tamano="grande" onClick={onManual}>
            <Pencil size={20} aria-hidden="true" />
            {t.comun.escribirAMano}
          </Boton>
          {puedeActivarse(estadoLocal) && (
            <Boton
              onClick={() => {
                void activar();
                onVolver();
              }}
            >
              {t.inicio.activarLocal}
            </Boton>
          )}
          <Boton onClick={onVolver}>{t.comun.volverInicio}</Boton>
        </>
      }
    >
      {textoNoLeido(estadoLocal, t)}
    </Cierre>
  );
}

export function PantallaError({
  mensaje,
  onReintentar,
  onManual,
  onVolver,
}: {
  mensaje: string;
  onReintentar: (() => void) | null;
  onManual: () => void;
  onVolver: () => void;
}) {
  const { t } = useTextos();
  return (
    <Cierre
      icono={<OctagonAlert size={40} aria-hidden="true" className="text-urgent" />}
      titulo={t.cierres.errorTitulo}
      acciones={
        <>
          {onReintentar && (
            <Boton variante="primario" tamano="grande" onClick={onReintentar}>
              {t.comun.reintentar}
            </Boton>
          )}
          <Boton variante={onReintentar ? "secundario" : "primario"} tamano={onReintentar ? "normal" : "grande"} onClick={onManual}>
            <Pencil size={18} aria-hidden="true" />
            {t.comun.escribirAMano}
          </Boton>
          <Boton variante="fantasma" onClick={onVolver}>
            {t.comun.volverInicio}
          </Boton>
        </>
      }
    >
      <p role="alert">{mensaje}</p>
    </Cierre>
  );
}

export function PantallaGuardado({ registro, onOtro }: { registro: RegistroDocumento | null; onOtro: () => void }) {
  const { t, idioma } = useTextos();
  const momento = registro ? new Date(registro.creadoEn) : null;
  const momentoValido = momento !== null && !Number.isNaN(momento.getTime());
  return (
    <Cierre
      icono={<CircleCheck size={40} aria-hidden="true" className="text-ok" />}
      titulo={t.guardado.titulo}
      acciones={
        <>
          <Boton variante="primario" tamano="grande" onClick={onOtro}>
            {t.guardado.otro}
          </Boton>
          {registro ? (
            <Link href={rutaDetalle(registro.id)} className={clasesBoton("secundario")}>
              {t.guardado.ver}
            </Link>
          ) : null}
          <Link href={RUTA_HISTORIAL} className={clasesBoton("fantasma")}>
            {t.guardado.historial}
          </Link>
        </>
      }
    >
      {registro ? (
        <div className="mt-2 flex flex-col gap-1 rounded-xl border border-border p-4 text-ink">
          <span className="text-[15px] font-medium">{registro.documento.emisor ?? t.comun.sinProveedor}</span>
          <span className="text-[13px] text-ink2">
            {textoTipo(registro.documento.tipoDocumento, t)}
            {registro.documento.folio && (
              <>
                {" "}
                <span className="font-mono text-xs">{t.guardado.folio} {registro.documento.folio}</span>
              </>
            )}{" "}
            · {fecha(registro.documento.fecha, t.comun.sinFecha)}
          </span>
          {momento && momentoValido && (
            <span className="num text-[13px] text-ink2">
              {t.guardado.guardadoEl}: {fecha(fechaLocal(momento), t.comun.sinFecha)},{" "}
              {momento.toLocaleTimeString(idioma === "es" ? "es-CL" : "en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} ·{" "}
              {t.guardado.horaLocal}
            </span>
          )}
          <div className="mt-2 flex items-end justify-between gap-3">
            <Origen origen={registro.procedencia} leido chico />
            <span className="num text-2xl font-medium tracking-[-0.01em]">{pesos(registro.documento.total)}</span>
          </div>
        </div>
      ) : (
        t.guardado.enHistorial
      )}
    </Cierre>
  );
}

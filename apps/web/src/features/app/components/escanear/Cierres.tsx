"use client";

import type { RegistroDocumento } from "@facturin/core";
import { CircleCheck, FileText, OctagonAlert, Pencil } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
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
  return (
    <Cierre
      icono={<FileText size={40} aria-hidden="true" className="text-ink2" />}
      titulo="No se leyó el documento"
      acciones={
        <>
          <Boton variante="primario" tamano="grande" onClick={onManual}>
            <Pencil size={20} aria-hidden="true" />
            Escribir los datos a mano
          </Boton>
          <Boton onClick={onVolver}>Volver al inicio</Boton>
        </>
      }
    >
      La foto no salió de tu equipo. Puedes escribir los datos a mano o probar con otra foto, más cerca y con buena luz.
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
  return (
    <Cierre
      icono={<OctagonAlert size={40} aria-hidden="true" className="text-urgent" />}
      titulo="No se pudo leer el documento"
      acciones={
        <>
          {onReintentar && (
            <Boton variante="primario" tamano="grande" onClick={onReintentar}>
              Reintentar
            </Boton>
          )}
          <Boton variante={onReintentar ? "secundario" : "primario"} tamano={onReintentar ? "normal" : "grande"} onClick={onManual}>
            <Pencil size={18} aria-hidden="true" />
            Escribir los datos a mano
          </Boton>
          <Boton variante="fantasma" onClick={onVolver}>
            Volver al inicio
          </Boton>
        </>
      }
    >
      <p role="alert">{mensaje}</p>
    </Cierre>
  );
}

export function PantallaGuardado({ registro, onOtro }: { registro: RegistroDocumento | null; onOtro: () => void }) {
  return (
    <Cierre
      icono={<CircleCheck size={40} aria-hidden="true" className="text-ok" />}
      titulo="Documento guardado"
      acciones={
        <>
          <Boton variante="primario" tamano="grande" onClick={onOtro}>
            Escanear otro documento
          </Boton>
          {registro ? (
            <Link href={rutaDetalle(registro.id)} className={clasesBoton("secundario")}>
              Ver el documento
            </Link>
          ) : null}
          <Link href={RUTA_HISTORIAL} className={clasesBoton("fantasma")}>
            Ir al historial
          </Link>
        </>
      }
    >
      {registro ? (
        <div className="mt-2 flex flex-col gap-1 rounded-xl border border-border p-4 text-ink">
          <span className="text-[15px] font-medium">{registro.documento.emisor ?? "Sin proveedor"}</span>
          <span className="text-[13px] text-ink2">
            {textoTipo(registro.documento.tipoDocumento)}
            {registro.documento.folio && (
              <>
                {" "}
                <span className="font-mono text-xs">N° {registro.documento.folio}</span>
              </>
            )}{" "}
            · {fecha(registro.documento.fecha)}
          </span>
          <div className="mt-2 flex items-end justify-between gap-3">
            <Origen origen={registro.procedencia} leido chico />
            <span className="num text-2xl font-medium tracking-[-0.01em]">{pesos(registro.documento.total)}</span>
          </div>
        </div>
      ) : (
        "Quedó en el historial de este equipo."
      )}
    </Cierre>
  );
}

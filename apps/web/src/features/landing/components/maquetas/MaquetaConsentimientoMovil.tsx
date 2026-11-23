import { Cloud } from "lucide-react";
import { BotonFalso, DocumentoEsqueleto, MarcoTelefono } from "./piezas";

export function MaquetaConsentimientoMovil() {
  return (
    <MarcoTelefono etiqueta="Vista del celular: Facturín pregunta si puede analizar la foto en la nube, y dice qué se envía y a quién.">
      <div className="absolute inset-0 flex flex-col gap-4 p-4">
        <div className="flex h-10 items-center justify-between">
          <span className="text-[15px] font-medium">Leyendo documento</span>
          <span className="text-[13px] text-ink2">Factura</span>
        </div>
        <div className="flex justify-center rounded-xl border border-border bg-paper p-6">
          <DocumentoEsqueleto alto="h-[230px]" />
        </div>
      </div>
      <div className="absolute inset-0 bg-scrim" />
      <div className="absolute inset-x-0 bottom-0 box-border flex flex-col gap-4 rounded-t-2xl bg-glass px-4 pt-3 pb-6 shadow-hoja backdrop-blur-[28px] backdrop-saturate-[1.6]">
        <div className="h-1 w-9 self-center rounded-full bg-border-strong" />
        <div className="flex flex-col gap-2">
          <div className="text-xl leading-[1.3] font-medium">¿Analizar este documento en la nube?</div>
          <div className="text-[15px] leading-normal text-ink2">
            Este equipo no puede leer facturas en local. Para analizar este documento, la foto saldrá de tu equipo y se
            leerá en la nube.
          </div>
        </div>
        <div className="flex flex-col rounded-xl border border-border bg-canvas">
          <div className="flex gap-3 border-b border-border px-4 py-3">
            <span className="w-[76px] shrink-0 text-[13px] text-ink2">Qué se envía</span>
            <span className="text-sm">La foto del documento</span>
          </div>
          <div className="flex gap-3 px-4 py-3">
            <span className="w-[76px] shrink-0 text-[13px] text-ink2">A quién</span>
            <span className="text-sm">A Google, que la lee con Gemini</span>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <BotonFalso className="h-[52px] text-base">
            <Cloud size={20} aria-hidden="true" />
            Analizar en la nube
          </BotonFalso>
          <BotonFalso primario className="h-[52px] text-base">
            Dejarlo en mi equipo
          </BotonFalso>
        </div>
      </div>
    </MarcoTelefono>
  );
}

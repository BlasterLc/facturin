import { Cloud } from "lucide-react";
import { BotonFalso, DocumentoEsqueleto, EtiquetaEstado, PuntoEquipo } from "./piezas";

const CAMPOS = [
  { etiqueta: "Proveedor", valor: "Bebidas del Sur Ltda.", mono: false },
  { etiqueta: "RUT", valor: "76.123.456-7", mono: true },
  { etiqueta: "N° de folio", valor: "48213", mono: true },
  { etiqueta: "Fecha", valor: "21-11-2026", mono: false },
] as const;

const ITEMS = [
  { codigo: "1001", descripcion: "Bebida cola 350cc pack x6", cantidad: "3", precio: "$11.895", neto: "$9.679", marcado: false },
  { codigo: "1002", descripcion: "Bebida naranja 350cc pack x6", cantidad: "1", precio: "$4.214", neto: "$3.416", marcado: false },
  { codigo: "1003", descripcion: "Bebida lima 350cc pack x6", cantidad: "1", precio: "$4.214", neto: "$3.416", marcado: true },
] as const;

const COLUMNAS = "grid grid-cols-[56px_1fr_40px_80px_80px] gap-2 px-3 py-2.5";

export function MaquetaRevisionEscritorio() {
  return (
    <div
      role="img"
      aria-label="Vista del computador: pantalla de revisión de una factura, con un aviso de que el neto no cuadra y una corrección sugerida."
      className="w-[980px] max-w-full overflow-hidden rounded-xl border border-border-strong bg-canvas text-left shadow-elevado"
    >
      <div className="flex h-9 items-center gap-3 border-b border-border bg-paper px-3.5">
        <span className="flex gap-1.5">
          <i className="size-2.5 rounded-full bg-border-strong" />
          <i className="size-2.5 rounded-full bg-border-strong" />
          <i className="size-2.5 rounded-full bg-border-strong" />
        </span>
        <span className="mx-auto flex h-[22px] max-w-[320px] flex-1 items-center justify-center rounded-md border border-border bg-canvas font-mono text-[11px] text-ink2">
          facturin.app/revisar
        </span>
      </div>
      <div className="h-[627px] w-[980px] overflow-hidden">
        <div className="h-[640px] w-[1000px] origin-top-left scale-[0.98] overflow-hidden bg-canvas">
          <div className="flex h-14 items-center justify-between border-b border-border px-6">
            <div className="flex items-center gap-3">
              <span className="font-display text-xl font-medium tracking-[-0.01em]">Revisar documento</span>
              <span className="flex items-center gap-2 text-[13px] text-ink2">
                <PuntoEquipo />
                Leído en tu equipo
              </span>
            </div>
            <div className="flex gap-2">
              <BotonFalso className="h-9 px-4 text-[15px]">Descartar</BotonFalso>
              <BotonFalso primario className="h-9 px-4 text-[15px]">
                Guardar
              </BotonFalso>
            </div>
          </div>
          <div className="grid grid-cols-[240px_1fr] gap-6 p-6">
            <div className="flex flex-col gap-3">
              <div className="flex justify-center rounded-xl border border-border bg-paper py-5">
                <DocumentoEsqueleto />
              </div>
              <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-canvas p-4">
                <EtiquetaEstado tono="urgente">No cuadra</EtiquetaEstado>
                <div className="text-[15px] leading-[1.3] font-medium">Hay 3 montos por revisar y 1 línea para mirar</div>
                <div className="text-sm leading-normal text-ink2">
                  Los ítems suman $16.511 y el neto dice $16.613. Corrige el monto o pide un análisis más preciso en la nube.
                </div>
                <BotonFalso className="h-10 w-full text-[15px]">
                  <Cloud size={18} aria-hidden="true" />
                  Analizar en la nube
                </BotonFalso>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-[1.4fr_1fr_0.8fr_1fr] gap-3">
                {CAMPOS.map((campo) => (
                  <div key={campo.etiqueta} className="flex flex-col gap-1">
                    <span className="text-xs text-ink2">{campo.etiqueta}</span>
                    <div
                      className={`flex h-10 items-center rounded-md border border-border-control bg-canvas px-3 ${campo.mono ? "font-mono text-[13px]" : "text-sm"}`}
                    >
                      {campo.valor}
                    </div>
                  </div>
                ))}
              </div>
              <div className="overflow-hidden rounded-xl border border-border">
                <div className={`${COLUMNAS} bg-paper text-xs text-ink2`}>
                  <span>Código</span>
                  <span>Descripción</span>
                  <span>Cant.</span>
                  <span className="text-right">Precio</span>
                  <span className="text-right">Neto línea</span>
                </div>
                {ITEMS.map((item) => (
                  <div key={item.codigo} className={`${COLUMNAS} items-center border-t border-border text-[13px]`}>
                    <span className="font-mono text-xs text-ink2">{item.codigo}</span>
                    <span>{item.descripcion}</span>
                    <span className="tabular-nums">{item.cantidad}</span>
                    <span className="text-right tabular-nums">{item.precio}</span>
                    <span className={`text-right tabular-nums ${item.marcado ? "rounded-md bg-attn-soft px-1.5 py-0.5 text-attn" : ""}`}>
                      {item.neto}
                    </span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2 rounded-xl border border-border px-4 py-3.5">
                  <span className="text-xs text-ink2">Neto</span>
                  <span className="text-2xl font-medium tracking-[-0.01em] tabular-nums">$16.613</span>
                  <span className="text-[13px] leading-[1.4] text-ink2">
                    El neto probablemente es <b className="font-medium text-ink">$16.511</b>
                  </span>
                </div>
                <div className="flex flex-col gap-2 rounded-xl border border-border px-4 py-3.5">
                  <span className="text-xs text-ink2">Total</span>
                  <span className="text-2xl font-medium tracking-[-0.01em] tabular-nums">$20.732</span>
                  <div className="flex gap-2">
                    <BotonFalso primario className="h-8 px-3 text-[13px]">
                      Aplicar $16.511
                    </BotonFalso>
                    <BotonFalso className="h-8 px-3 text-[13px]">Ignorar</BotonFalso>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

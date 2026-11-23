import type { ReactNode } from "react";

export function PuntoEquipo() {
  return <span className="size-2.5 shrink-0 rounded-full bg-ink" />;
}

export function PuntoNube() {
  return <span className="box-border size-2.5 shrink-0 rounded-full border-2 border-muted" />;
}

export function DocumentoEsqueleto({ alto }: { alto?: string }) {
  return (
    <div className={`box-border flex w-[200px] flex-col gap-[7px] rounded-md border border-border bg-canvas p-3.5 ${alto ?? ""}`}>
      <div className="flex justify-between">
        <div className="h-2 w-[70px] rounded-xs bg-border-strong" />
        <div className="h-2 w-9 rounded-xs bg-border-strong" />
      </div>
      <div className="h-[5px] w-[90px] rounded-xs bg-border" />
      <div className="mt-2 h-[5px] rounded-xs bg-border" />
      <div className="h-[5px] rounded-xs bg-border" />
      <div className="h-[5px] rounded-xs bg-border" />
      <div className="h-[5px] w-4/5 rounded-xs bg-border" />
      <div className="h-[5px] rounded-xs bg-border" />
      <div className="h-[5px] w-3/5 rounded-xs bg-border" />
      <div className="h-[30px]" />
      <div className="h-2 w-14 self-end rounded-xs bg-border-strong" />
    </div>
  );
}

type BotonFalsoProps = {
  children: ReactNode;
  primario?: boolean;
  className?: string;
};

export function BotonFalso({ children, primario = false, className = "" }: BotonFalsoProps) {
  const estilo = primario ? "bg-ink text-white" : "border border-border-strong bg-canvas";
  return (
    <div className={`flex items-center justify-center gap-2 rounded-lg font-medium ${estilo} ${className}`}>
      {children}
    </div>
  );
}

type EtiquetaEstadoProps = {
  tono: "urgente" | "ok" | "atencion";
  children: ReactNode;
  className?: string;
};

const TONOS: Record<EtiquetaEstadoProps["tono"], string> = {
  urgente: "bg-urgent-soft text-urgent",
  ok: "bg-ok-soft text-ok",
  atencion: "bg-attn-soft text-attn",
};

export function EtiquetaEstado({ tono, children, className = "h-7 px-3 text-[13px]" }: EtiquetaEstadoProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 self-start whitespace-nowrap rounded-full font-medium ${TONOS[tono]} ${className}`}>
      {children}
    </span>
  );
}

type MarcoTelefonoProps = {
  children: ReactNode;
  etiqueta: string;
  alto?: "corto" | "largo";
};

export function MarcoTelefono({ children, etiqueta, alto = "corto" }: MarcoTelefonoProps) {
  const visible = alto === "corto" ? "h-[514px]" : "h-[546px]";
  const interior = alto === "corto" ? "h-[660px]" : "h-[700px]";
  return (
    <div role="img" aria-label={etiqueta} className="w-[304px] max-w-full overflow-hidden rounded-2xl border border-border-strong bg-canvas text-left shadow-elevado">
      <div className={`w-[304px] overflow-hidden ${visible}`}>
        <div className={`relative w-[390px] origin-top-left scale-[0.78] ${interior}`}>{children}</div>
      </div>
    </div>
  );
}

export function PanelPuntos({ children }: { children: ReactNode }) {
  return (
    <div className="puntos flex items-center justify-center rounded-2xl border border-border bg-paper p-[clamp(24px,5vw,56px)]">
      {children}
    </div>
  );
}

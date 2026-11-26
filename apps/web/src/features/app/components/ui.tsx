import { Check, Cloud, HardDrive, OctagonAlert, TriangleAlert } from "lucide-react";
import type { OrigenRegistro } from "@facturin/core";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { useTextos } from "../hooks/useTextos";
import type { EstadoLectura } from "../lib/formato";

type Variante = "primario" | "secundario" | "fantasma" | "peligro" | "acento";
type Tamano = "normal" | "grande" | "chico";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-ink text-white hover:bg-ink-hover",
  secundario: "border border-border-strong bg-canvas text-ink hover:bg-paper",
  fantasma: "bg-transparent text-ink2 hover:bg-paper hover:text-ink",
  peligro: "bg-transparent text-urgent hover:bg-urgent-soft",
  acento: "border border-accent-strong bg-canvas text-accent-strong hover:bg-accent-soft",
};

const TAMANOS: Record<Tamano, string> = {
  normal: "h-11 px-4 text-[15px] md:h-10 md:text-[13px]",
  grande: "h-14 px-6 text-[17px] md:h-11 md:px-5 md:text-[13px]",
  chico: "h-11 px-3 text-[15px] md:h-9 md:text-[13px]",
};

export function clasesBoton(variante: Variante = "secundario", tamano: Tamano = "normal"): string {
  return `inline-flex items-center justify-center gap-2 rounded-lg font-medium tracking-[0.005em] whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTES[variante]} ${TAMANOS[tamano]}`;
}

export function Boton({
  variante,
  tamano,
  className = "",
  type = "button",
  ...resto
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; tamano?: Tamano }) {
  return <button type={type} className={`${clasesBoton(variante, tamano)} ${className}`} {...resto} />;
}

export function PuntoOrigen({ origen, chico = false }: { origen: OrigenRegistro; chico?: boolean }) {
  const tamano = chico ? "size-2" : "size-2.5";
  if (origen === "manual") return null;
  return origen === "dispositivo" ? (
    <span aria-hidden="true" className={`${tamano} shrink-0 rounded-full bg-ink`} />
  ) : (
    <span aria-hidden="true" className={`${tamano} shrink-0 rounded-full border-2 border-muted`} />
  );
}

export function Origen({ origen, leido = false, chico = false }: { origen: OrigenRegistro; leido?: boolean; chico?: boolean }) {
  const { t } = useTextos();
  const texto = leido
    ? { dispositivo: t.origen.leidoDispositivo, nube: t.origen.leidoNube, manual: t.origen.manual }[origen]
    : { dispositivo: t.origen.dispositivo, nube: t.origen.nube, manual: t.origen.manual }[origen];
  return (
    <span className={`inline-flex items-center gap-2 text-ink2 ${chico ? "text-xs" : "text-[13px]"}`}>
      <PuntoOrigen origen={origen} chico={chico} />
      {texto}
    </span>
  );
}

export function Estado({ estado, grande = false }: { estado: EstadoLectura; grande?: boolean }) {
  const { t } = useTextos();
  const tamano = grande ? "h-7 gap-1.5 pr-3 pl-2 text-[13px]" : "h-6 gap-1 pr-2 pl-1.5 text-xs";
  const icono = grande ? 16 : 14;
  if (estado === "cuadra") {
    return (
      <span className={`inline-flex items-center rounded-full bg-ok-soft font-medium text-ok ${tamano}`}>
        <Check size={icono} strokeWidth={2.5} aria-hidden="true" />
        {t.estado.cuadra}
      </span>
    );
  }
  if (estado === "revisar") {
    return (
      <span className={`inline-flex items-center rounded-full bg-attn-soft font-medium text-attn ${tamano}`}>
        <TriangleAlert size={icono} aria-hidden="true" />
        {t.estado.revisar}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center rounded-full bg-urgent-soft font-medium text-urgent ${tamano}`}>
      <OctagonAlert size={icono} aria-hidden="true" />
      {t.estado.noCuadra}
    </span>
  );
}

export function MensajeCampo({ tipo, children }: { tipo: "error" | "advertencia"; children: ReactNode }) {
  const Icono = tipo === "error" ? OctagonAlert : TriangleAlert;
  return (
    <p className={`flex items-start gap-1.5 text-[13px] leading-normal ${tipo === "error" ? "text-urgent" : "text-attn"}`}>
      <Icono size={16} aria-hidden="true" className="mt-0.5" />
      <span>{children}</span>
    </p>
  );
}

export function Aviso({ tipo, children }: { tipo: "error" | "advertencia"; children: ReactNode }) {
  const Icono = tipo === "error" ? OctagonAlert : TriangleAlert;
  const color = tipo === "error" ? "bg-urgent-soft text-urgent" : "bg-attn-soft text-attn";
  return (
    <div role={tipo === "error" ? "alert" : undefined} className={`flex items-start gap-2 rounded-lg px-3 py-2 text-[13px] leading-normal ${color}`}>
      <Icono size={16} aria-hidden="true" className="mt-0.5" />
      <div>{children}</div>
    </div>
  );
}

export function Contadores({
  conteo,
  conManual = false,
  titulo,
}: {
  conteo: Record<OrigenRegistro, number> | null;
  conManual?: boolean;
  titulo?: string;
}) {
  const { t } = useTextos();
  const valor = (n: number | undefined) => (conteo ? n : "–");
  const celdas: Array<{ clave: OrigenRegistro; texto: string }> = [
    { clave: "dispositivo", texto: t.origen.dispositivo },
    { clave: "nube", texto: t.origen.nube },
    ...(conManual ? [{ clave: "manual" as const, texto: t.origen.aMano }] : []),
  ];
  return (
    <div className="flex flex-col gap-3">
      {titulo && <h2 className="text-[13px] leading-snug font-medium text-ink2">{titulo}</h2>}
      <div className={`grid gap-4 ${conManual ? "grid-cols-3" : "grid-cols-2"}`}>
        {celdas.map((c) => (
          <div key={c.clave} className="flex flex-col gap-1">
            <span className="num text-[32px] leading-[1.05] font-medium tracking-[-0.02em]">{valor(conteo?.[c.clave])}</span>
            <span className="flex items-center gap-2 text-[13px] leading-tight text-ink2 md:text-sm">
              <PuntoOrigen origen={c.clave} />
              {c.texto}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Tarjeta({ className = "", ...resto }: HTMLAttributes<HTMLElement>) {
  return <section className={`rounded-xl border border-border bg-canvas ${className}`} {...resto} />;
}

export function IconoNube({ size = 20 }: { size?: number }) {
  return <Cloud size={size} aria-hidden="true" />;
}

export function IconoEquipo({ size = 20 }: { size?: number }) {
  return <HardDrive size={size} aria-hidden="true" />;
}

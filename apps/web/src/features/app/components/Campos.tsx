"use client";

import { textoHallazgo } from "../lib/hallazgo";
import { aEntero, normalizarRut } from "@facturin/core";
import type { Hallazgo } from "@facturin/core";
import { useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useTextos } from "../hooks/useTextos";
import { numero, pesos, rut } from "../lib/formato";
import { parsearMonto } from "../lib/monto";
import { MensajeCampo } from "./ui";

export type HallazgosCampo = { errores: Hallazgo[]; advertencias: Hallazgo[] };

export const SIN_HALLAZGOS: HallazgosCampo = { errores: [], advertencias: [] };

export function clasesEntrada(hallazgos: HallazgosCampo = SIN_HALLAZGOS, extra = ""): string {
  const borde =
    hallazgos.errores.length > 0
      ? "border-urgent-line"
      : hallazgos.advertencias.length > 0
        ? "border-attn-line"
        : "border-border-control";
  return `h-12 w-full min-w-0 rounded-md border bg-canvas px-3 text-base text-ink md:h-10 md:text-sm ${borde} ${extra}`;
}

export function Campo({
  id,
  etiqueta,
  hallazgos = SIN_HALLAZGOS,
  className = "",
  children,
  despues,
}: {
  id: string;
  etiqueta: ReactNode;
  hallazgos?: HallazgosCampo;
  className?: string;
  children: ReactNode;
  despues?: ReactNode;
}) {
  const { idioma } = useTextos();
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] leading-snug font-medium text-ink2">
        {etiqueta}
      </label>
      {children}
      {hallazgos.errores.map((h, i) => (
        <MensajeCampo key={`e${i}`} tipo="error">
          {textoHallazgo(h, idioma)}
        </MensajeCampo>
      ))}
      {hallazgos.advertencias.map((h, i) => (
        <MensajeCampo key={`a${i}`} tipo="advertencia">
          {textoHallazgo(h, idioma)}
        </MensajeCampo>
      ))}
      {despues}
    </div>
  );
}

type PropsEntrada = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { hallazgos?: HallazgosCampo };

/**
 * Entrada que muestra el valor formateado y, mientras se escribe, el texto tal cual.
 * Cada cambio se interpreta y se entrega de inmediato, para validar en vivo.
 */
function EntradaEditable<T>({
  valor,
  onCambiar,
  formatear,
  formatearAlEditar = formatear,
  interpretar,
  hallazgos,
  className = "",
  ...resto
}: PropsEntrada & {
  valor: T;
  onCambiar: (v: T) => void;
  formatear: (v: T) => string;
  formatearAlEditar?: (v: T) => string;
  interpretar: (texto: string) => T;
}) {
  const [borrador, setBorrador] = useState<string | null>(null);
  // Al enfocar, el texto cambia de formato y se pierde la selección del tabulador: sin reponerla,
  // lo que se escribe se agrega al valor anterior.
  const porSeleccionar = useRef<HTMLInputElement | null>(null);
  useLayoutEffect(() => {
    porSeleccionar.current?.select();
    porSeleccionar.current = null;
  });
  const invalido = !!hallazgos && hallazgos.errores.length > 0;
  return (
    <input
      {...resto}
      aria-invalid={invalido || undefined}
      className={clasesEntrada(hallazgos, className)}
      value={borrador ?? formatear(valor)}
      onFocus={(e) => {
        const texto = formatearAlEditar(valor);
        if (texto !== e.target.value) porSeleccionar.current = e.target;
        setBorrador(texto);
        resto.onFocus?.(e);
      }}
      onChange={(e) => {
        setBorrador(e.target.value);
        onCambiar(interpretar(e.target.value));
      }}
      onBlur={(e) => {
        setBorrador(null);
        resto.onBlur?.(e);
      }}
    />
  );
}

export function EntradaTexto({
  valor,
  onCambiar,
  ...resto
}: PropsEntrada & { valor: string | null; onCambiar: (v: string | null) => void }) {
  return (
    <EntradaEditable
      type="text"
      {...resto}
      valor={valor}
      onCambiar={onCambiar}
      formatear={(v) => v ?? ""}
      interpretar={(t) => (t.trim() === "" ? null : t)}
    />
  );
}

export function EntradaMonto({
  valor,
  onCambiar,
  ...resto
}: PropsEntrada & { valor: number | null; onCambiar: (v: number | null) => void }) {
  return (
    <EntradaEditable
      type="text"
      inputMode="numeric"
      autoComplete="off"
      {...resto}
      className={`num font-medium ${resto.className ?? ""}`}
      valor={valor}
      onCambiar={onCambiar}
      formatear={(v) => (v === null ? "" : pesos(v))}
      formatearAlEditar={numero}
      interpretar={parsearMonto}
    />
  );
}

export function EntradaNumero({
  valor,
  onCambiar,
  ...resto
}: PropsEntrada & { valor: number | null; onCambiar: (v: number | null) => void }) {
  return (
    <EntradaEditable
      type="text"
      inputMode="decimal"
      autoComplete="off"
      {...resto}
      className={`num ${resto.className ?? ""}`}
      valor={valor}
      onCambiar={onCambiar}
      formatear={numero}
      interpretar={aEntero}
    />
  );
}

export function EntradaRut({
  valor,
  onCambiar,
  ...resto
}: PropsEntrada & { valor: string | null; onCambiar: (v: string | null) => void }) {
  return (
    <EntradaEditable
      type="text"
      autoComplete="off"
      spellCheck={false}
      {...resto}
      className={`font-mono text-sm md:text-[13px] ${resto.className ?? ""}`}
      valor={valor}
      onCambiar={onCambiar}
      formatear={(v) => (v === null ? "" : rut(v))}
      formatearAlEditar={(v) => v ?? ""}
      interpretar={(t) => normalizarRut(t.trim())}
    />
  );
}

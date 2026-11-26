"use client";

import { useTextos } from "../hooks/useTextos";

/** Interruptor ES / EN: cambia los textos de todas las pantallas sin recargar. */
export function SelectorIdioma() {
  const { t, idioma, cambiar } = useTextos();
  const ingles = idioma === "en";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ingles}
      aria-label={`${t.idioma.etiqueta}: ${ingles ? t.idioma.en : t.idioma.es}`}
      onClick={() => cambiar(ingles ? "es" : "en")}
      className="relative grid h-9 w-[76px] shrink-0 grid-cols-2 items-center rounded-full border border-border-strong bg-paper text-xs font-semibold"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-canvas shadow-sm ring-1 ring-border transition-transform duration-150 motion-reduce:transition-none ${
          ingles ? "translate-x-full" : "translate-x-0"
        }`}
      />
      <span aria-hidden="true" className={`relative text-center ${ingles ? "text-ink2" : "text-ink"}`}>
        ES
      </span>
      <span aria-hidden="true" className={`relative text-center ${ingles ? "text-ink" : "text-ink2"}`}>
        EN
      </span>
    </button>
  );
}

"use client";

import type { Idioma } from "@facturin/core";
import { useTextos } from "../hooks/useTextos";

/** Selector de idioma: cambia los textos de todas las pantallas sin recargar. */
export function SelectorIdioma() {
  const { t, idioma, cambiar } = useTextos();
  const id = "selector-idioma";
  return (
    <div className="flex items-center">
      <label htmlFor={id} className="sr-only">
        {t.idioma.etiqueta}
      </label>
      <select
        id={id}
        value={idioma}
        onChange={(e) => cambiar(e.target.value as Idioma)}
        className="h-9 rounded-lg border border-border bg-canvas px-2 text-sm font-medium text-ink2"
      >
        <option value="es">{t.idioma.es}</option>
        <option value="en">{t.idioma.en}</option>
      </select>
    </div>
  );
}

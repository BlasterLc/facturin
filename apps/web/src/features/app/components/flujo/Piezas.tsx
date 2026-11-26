"use client";

import { LoaderCircle, OctagonAlert, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { useTextos } from "../../hooks/useTextos";
import { Boton } from "../ui";

/** Rellena `{clave}` en una plantilla de texto; deja intacta la clave que no se entrega. */
export function llenar(plantilla: string, datos: Record<string, string | number>): string {
  return plantilla.replace(/\{(\w+)\}/g, (m, k: string) => (k in datos ? String(datos[k]) : m));
}

/** Tarjeta central para estados sin contenido (vacío, no aplica, sin productos). */
export function Vacio({ icono, titulo, children }: { icono: ReactNode; titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-paper px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-border bg-canvas text-ink2">{icono}</span>
      <h2 className="text-xl leading-snug font-medium tracking-[-0.005em] text-balance">{titulo}</h2>
      <p className="text-[15px] leading-normal text-pretty text-ink2">{children}</p>
    </div>
  );
}

/** Aviso de error con reintento opcional. */
export function Fallo({ texto, onReintentar, onSalir }: { texto: string; onReintentar?: () => void; onSalir?: () => void }) {
  const { t } = useTextos();
  return (
    <div role="alert" className="flex gap-3 rounded-xl border border-urgent-line/40 bg-urgent-soft p-4 text-urgent">
      <OctagonAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="flex flex-col gap-2">
        <span className="text-sm leading-normal">{texto}</span>
        {(onReintentar || onSalir) && (
          <div className="flex flex-wrap gap-2">
            {onReintentar && (
              <Boton variante="secundario" className="self-start border-urgent bg-canvas text-urgent" onClick={onReintentar}>
                <RefreshCw size={18} aria-hidden="true" />
                {t.comun.reintentar}
              </Boton>
            )}
            {onSalir && (
              <Boton variante="secundario" className="self-start bg-canvas" onClick={onSalir}>
                {t.comun.seguirSinEsto}
              </Boton>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Esqueleto de carga con un texto de estado. */
export function Cargando({ texto, altoBloque = 140, bloques = 1 }: { texto: string; altoBloque?: number; bloques?: number }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <p role="status" className="flex items-center gap-2 text-sm text-ink2">
        <LoaderCircle size={18} aria-hidden="true" className="animate-spin" />
        {texto}
      </p>
      {Array.from({ length: bloques }, (_, i) => (
        <div key={i} className="flex flex-col gap-2.5 rounded-xl border border-border bg-canvas p-4">
          <div className="h-3.5 w-[55%] rounded-lg bg-border" />
          <div className="h-2.5 w-4/5 rounded-lg bg-border" />
          <div className="w-full rounded-lg bg-border" style={{ height: altoBloque }} />
        </div>
      ))}
    </div>
  );
}

/**
 * Estados de lectura de un documento: fallo con reintento, cargando y no encontrado. Devuelve
 * `null` cuando hay datos que mostrar.
 */
export function EstadoLecturaDocumento({
  cargando,
  falloCargar,
  noEncontrado,
  recargar,
  textoCargando,
  altoBloque,
  bloques,
  onSalir,
}: {
  cargando: boolean;
  falloCargar: boolean;
  noEncontrado: boolean;
  recargar: () => void;
  textoCargando: string;
  altoBloque?: number;
  bloques?: number;
  /** Salida a la etapa siguiente: sin ella, un fallo persistente deja a la persona atrapada. */
  onSalir?: () => void;
}) {
  const { t } = useTextos();
  if (falloCargar) return <Fallo texto={t.comun.errorCargar} onReintentar={recargar} onSalir={onSalir} />;
  if (cargando) return <Cargando texto={textoCargando} altoBloque={altoBloque} bloques={bloques} />;
  if (noEncontrado) return <Fallo texto={t.comun.noEncontrado} onSalir={onSalir} />;
  return null;
}

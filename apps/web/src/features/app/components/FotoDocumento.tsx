"use client";

import { X } from "lucide-react";
import { useRef } from "react";
import { useTextos } from "../hooks/useTextos";
import { Boton } from "./ui";

export function HojaDeEjemplo({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex flex-col gap-2.5 overflow-hidden rounded-md border border-border bg-canvas p-5 ${className}`}>
      <div className="flex justify-between">
        <div className="h-3 w-36 rounded-sm bg-border-strong" />
        <div className="h-3 w-16 rounded-sm bg-border-strong" />
      </div>
      <div className="h-2 w-44 rounded-sm bg-border" />
      <div className="mt-4 h-2 rounded-sm bg-border" />
      <div className="h-2 rounded-sm bg-border" />
      <div className="h-2 rounded-sm bg-border" />
      <div className="h-2 w-3/4 rounded-sm bg-border" />
      <div className="flex-1" />
      <div className="h-2.5 w-28 self-end rounded-sm bg-border-strong" />
    </div>
  );
}

/** Miniatura de la foto del documento y su versión ampliada en un diálogo. */
export function FotoDocumento({ url, className = "" }: { url: string | null; className?: string }) {
  const { t } = useTextos();
  const dialogo = useRef<HTMLDialogElement>(null);
  return (
    <section aria-label={t.foto.seccion} className={`flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-paper p-4 ${className}`}>
      {url ? (
        <img
          src={url}
          alt={t.foto.alt}
          className="h-[200px] w-full rounded-md border border-border bg-canvas object-contain md:h-[480px]"
        />
      ) : (
        <HojaDeEjemplo className="mx-auto h-[200px] w-full max-w-[260px] md:h-[480px] md:max-w-none" />
      )}
      {url && (
        <Boton onClick={() => dialogo.current?.showModal()}>{t.foto.ampliar}</Boton>
      )}
      {url && (
        <dialog
          ref={dialogo}
          aria-label={t.foto.ampliada}
          className="m-auto h-[calc(100dvh-32px)] max-h-none w-[calc(100vw-32px)] max-w-none rounded-2xl bg-canvas shadow-elevado backdrop:bg-scrim"
          onClick={(e) => {
            if (e.target === e.currentTarget) e.currentTarget.close();
          }}
        >
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-border px-4 py-2">
              <span className="text-[15px] font-medium">{t.foto.seccion}</span>
              <button
                type="button"
                aria-label={t.foto.cerrar}
                onClick={() => dialogo.current?.close()}
                className="flex size-11 items-center justify-center rounded-lg text-ink2 hover:bg-paper"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-paper p-4">
              <img src={url} alt={t.foto.alt} className="mx-auto max-w-full" />
            </div>
          </div>
        </dialog>
      )}
    </section>
  );
}

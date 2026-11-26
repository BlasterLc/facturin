"use client";

import { MascotaMuestra } from "../../../components/brand/Mascota";
import { useTextosPortada } from "../hooks/useTextosPortada";
import { BotonEmpezar, NotaSinInstalar } from "./BotonesLlamado";

export function LlamadoFinal() {
  const { t } = useTextosPortada();
  return (
    <section aria-labelledby="llamado-titulo" className="overflow-hidden border-t border-border bg-paper">
      <div aria-hidden="true" className="flex h-2">
        <div className="flex-1 bg-sol" />
        <div className="flex-1 bg-hoja" />
        <div className="flex-1 bg-accent" />
      </div>
      <div className="contenedor grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] items-center gap-12 py-[clamp(64px,10vw,120px)]">
        <div className="flex flex-col items-start gap-6">
          <h2
            id="llamado-titulo"
            className="m-0 font-display text-[clamp(2.25rem,5.4vw,4rem)] leading-[1.03] font-medium tracking-[-0.035em] text-balance"
          >
            {t.llamado.titulo1}
            <span className="text-accent">{t.llamado.titulo2}</span>
          </h2>
          <p className="m-0 max-w-[480px] text-lg leading-normal text-ink2">{t.llamado.texto}</p>
          <BotonEmpezar />
          <NotaSinInstalar />
        </div>
        <div className="relative flex items-center justify-center">
          <div aria-hidden="true" className="absolute bottom-11 left-1/2 h-4 w-[min(70%,240px)] -translate-x-1/2 rounded-full bg-sol" />
          <div className="relative aspect-square w-[min(100%,320px)]">
            <MascotaMuestra />
          </div>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useTextosPortada } from "../hooks/useTextosPortada";

const MARCAS = ["bg-sol", "bg-hoja", "bg-accent"] as const;

export function Problema() {
  const { t } = useTextosPortada();
  return (
    <section
      id="problema"
      aria-labelledby="problema-titulo"
      className="contenedor flex flex-col gap-[clamp(40px,6vw,72px)] py-[clamp(64px,10vw,128px)]"
    >
      <div className="flex max-w-[760px] flex-col gap-4">
        <h2
          id="problema-titulo"
          className="m-0 font-display text-[clamp(2rem,4.6vw,3.25rem)] leading-[1.05] font-medium tracking-[-0.03em] text-balance"
        >
          {t.problema.titulo}
        </h2>
        <p className="m-0 text-lg leading-[1.55] text-pretty text-ink2">
          {t.problema.texto}
        </p>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-[clamp(24px,4vw,48px)]">
        {t.problema.items.map((problema, i) => (
          <div key={problema.titulo} className="relative flex flex-col gap-3 border-t border-border-strong pt-6">
            <span aria-hidden="true" className={`absolute -top-[3px] left-0 h-[5px] w-10 rounded-full ${MARCAS[i]}`} />
            <h3 className="m-0 text-xl leading-[1.3] font-medium tracking-[-0.005em]">{problema.titulo}</h3>
            <p className="m-0 text-base leading-[1.55] text-pretty text-ink2">{problema.texto}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

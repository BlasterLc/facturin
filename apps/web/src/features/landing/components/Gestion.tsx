"use client";

import { CreditCard, PackageCheck, TrendingUp } from "lucide-react";
import { useTextosPortada } from "../hooks/useTextosPortada";

const ICONOS = [PackageCheck, TrendingUp, CreditCard] as const;
const MARCAS = ["bg-sol", "bg-hoja", "bg-accent"] as const;

export function Gestion() {
  const { t } = useTextosPortada();
  const g = t.gestion;
  return (
    <section id="gestion" aria-labelledby="gestion-titulo" className="border-t border-border bg-paper">
      <div className="contenedor flex flex-col gap-[clamp(40px,6vw,72px)] py-[clamp(64px,10vw,128px)]">
        <div className="flex max-w-[760px] flex-col gap-4">
          <h2
            id="gestion-titulo"
            className="m-0 font-display text-[clamp(2rem,4.6vw,3.25rem)] leading-[1.05] font-medium tracking-[-0.03em] text-balance"
          >
            {g.titulo1}
            <span className="text-accent">{g.titulo2}</span>
          </h2>
          <p className="m-0 text-lg leading-[1.55] text-pretty text-ink2">{g.texto}</p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-[clamp(24px,4vw,48px)]">
          {g.items.map((item, i) => {
            const Icono = ICONOS[i];
            return (
              <div key={item.titulo} className="relative flex flex-col gap-3 border-t border-border-strong pt-6">
                <span aria-hidden="true" className={`absolute -top-[3px] left-0 h-[5px] w-10 rounded-full ${MARCAS[i]}`} />
                <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">
                  <Icono size={22} aria-hidden="true" />
                </span>
                <h3 className="m-0 text-xl leading-[1.3] font-medium tracking-[-0.005em]">{item.titulo}</h3>
                <p className="m-0 text-base leading-[1.55] text-pretty text-ink2">{item.texto}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

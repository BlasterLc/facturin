"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { useTextosPortada } from "../hooks/useTextosPortada";
import { MaquetaConsentimientoMovil } from "./maquetas/MaquetaConsentimientoMovil";
import { MaquetaCorreccion } from "./maquetas/MaquetaCorreccion";
import { MaquetaHistorialMovil } from "./maquetas/MaquetaHistorialMovil";
import { PanelPuntos } from "./maquetas/piezas";

type PasoProps = {
  titulo: string;
  texto: string;
  marca: string;
  puntos?: readonly string[];
  ilustracion: ReactNode;
  invertido?: boolean;
};

function Paso({ titulo, texto, marca, puntos, ilustracion, invertido = false }: PasoProps) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(360px,100%),1fr))] items-center gap-[clamp(32px,6vw,80px)]">
      <div className={`flex flex-col gap-4 ${invertido ? "order-2" : ""}`}>
        <span aria-hidden="true" className={`h-1.5 w-8 rounded-full ${marca}`} />
        <h3 className="m-0 font-display text-[clamp(1.5rem,3vw,2rem)] leading-[1.15] font-medium tracking-[-0.02em] text-balance">
          {titulo}
        </h3>
        <p className="m-0 max-w-[460px] text-[17px] leading-[1.55] text-pretty text-ink2">{texto}</p>
        {puntos ? (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {puntos.map((punto) => (
              <li key={punto} className="flex items-start gap-2.5 text-[15px] leading-[1.45]">
                <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-strong">
                  <Check size={14} aria-hidden="true" />
                </span>
                {punto}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <PanelPuntos>{ilustracion}</PanelPuntos>
    </div>
  );
}

export function Solucion() {
  const { t } = useTextosPortada();
  const p = t.solucion;
  return (
    <section id="solucion" aria-labelledby="solucion-titulo" className="border-t border-border bg-canvas">
      <div className="contenedor flex flex-col gap-[clamp(56px,9vw,112px)] py-[clamp(64px,10vw,128px)]">
        <div className="flex max-w-[760px] flex-col gap-4">
          <h2
            id="solucion-titulo"
            className="m-0 font-display text-[clamp(2rem,4.6vw,3.25rem)] leading-[1.05] font-medium tracking-[-0.03em] text-balance"
          >
            {p.titulo1}
            <span className="text-accent">{p.titulo2}</span>
          </h2>
          <p className="m-0 text-lg leading-[1.55] text-pretty text-ink2">
            {p.texto}
          </p>
        </div>
        <Paso
          titulo={p.foto.titulo}
          texto={p.foto.texto}
          marca="bg-sol"
          puntos={p.foto.puntos}
          ilustracion={<MaquetaConsentimientoMovil />}
        />
        <Paso
          titulo={p.revision.titulo}
          texto={p.revision.texto}
          marca="bg-hoja"
          invertido
          ilustracion={<MaquetaCorreccion />}
        />
        <Paso
          titulo={p.guarda.titulo}
          texto={p.guarda.texto}
          marca="bg-accent"
          puntos={p.guarda.puntos}
          ilustracion={<MaquetaHistorialMovil />}
        />
      </div>
    </section>
  );
}

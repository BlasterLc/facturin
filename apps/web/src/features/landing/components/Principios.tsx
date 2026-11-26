"use client";

import { CodeXml } from "lucide-react";
import { useTextosPortada } from "../hooks/useTextosPortada";
import { PuntoEquipo, PuntoNube } from "./maquetas/piezas";

export function Principios() {
  const { t } = useTextosPortada();
  return (
    <section aria-label={t.principios.etiqueta} className="border-y border-border bg-paper">
      <ul className="contenedor m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6 py-6 text-[15px] font-medium">
        <li className="flex items-center gap-2.5">
          <PuntoEquipo />
          {t.principios.local}
        </li>
        <li className="flex items-center gap-2.5">
          <PuntoNube />
          {t.principios.nube}
        </li>
        <li className="flex items-center gap-2.5">
          <CodeXml size={20} aria-hidden="true" className="text-accent-strong" />
          {t.principios.codigo}
        </li>
      </ul>
    </section>
  );
}

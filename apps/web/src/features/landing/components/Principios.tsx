import { CodeXml } from "lucide-react";
import { PuntoEquipo, PuntoNube } from "./maquetas/piezas";

export function Principios() {
  return (
    <section aria-label="Principios" className="border-y border-border bg-paper">
      <ul className="contenedor m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6 py-6 text-[15px] font-medium">
        <li className="flex items-center gap-2.5">
          <PuntoEquipo />
          Lee primero en tu equipo
        </li>
        <li className="flex items-center gap-2.5">
          <PuntoNube />
          Usa la nube solo si lo autorizas
        </li>
        <li className="flex items-center gap-2.5">
          <CodeXml size={20} aria-hidden="true" className="text-accent-strong" />
          Código abierto, licencia Apache 2.0
        </li>
      </ul>
    </section>
  );
}

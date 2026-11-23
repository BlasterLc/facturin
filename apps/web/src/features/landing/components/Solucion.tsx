import { Check } from "lucide-react";
import type { ReactNode } from "react";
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
  return (
    <section id="solucion" aria-labelledby="solucion-titulo" className="border-t border-border bg-canvas">
      <div className="contenedor flex flex-col gap-[clamp(56px,9vw,112px)] py-[clamp(64px,10vw,128px)]">
        <div className="flex max-w-[760px] flex-col gap-4">
          <h2
            id="solucion-titulo"
            className="m-0 font-display text-[clamp(2rem,4.6vw,3.25rem)] leading-[1.05] font-medium tracking-[-0.03em] text-balance"
          >
            Una foto, una revisión y <span className="text-accent">listo</span>
          </h2>
          <p className="m-0 text-lg leading-[1.55] text-pretty text-ink2">
            Facturín lee el documento, revisa las cuentas con código y te muestra qué no cuadra antes de guardar.
          </p>
        </div>
        <Paso
          titulo="Saca la foto"
          texto="Con la cámara del celular o subiendo un archivo desde el computador. Sale: proveedor, RUT, folio, fecha, ítems, neto, IVA y total."
          marca="bg-sol"
          puntos={[
            "Si tu equipo puede leer en local, la foto no sale de él.",
            "Si no puede, te preguntamos antes de enviar nada a la nube.",
          ]}
          ilustracion={<MaquetaConsentimientoMovil />}
        />
        <Paso
          titulo="Revisa lo que no cuadra"
          texto="Los ítems tienen que sumar el neto, y el neto más el IVA tiene que dar el total. Si algo falla, te muestra la cifra y propone la corrección, que solo se aplica si tú lo decides."
          marca="bg-hoja"
          invertido
          ilustracion={<MaquetaCorreccion />}
        />
        <Paso
          titulo="Guarda y exporta"
          texto="Todo queda en tu historial, con dónde se leyó cada documento. Cuando lo necesites, lo exportas a CSV para Excel."
          marca="bg-accent"
          puntos={["Filtra por origen, estado o proveedor.", "Abre cualquier documento para ver lo que ingresaste."]}
          ilustracion={<MaquetaHistorialMovil />}
        />
      </div>
    </section>
  );
}

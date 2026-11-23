import { Check } from "lucide-react";
import { MascotaSaluda } from "../../../components/brand/Mascota";
import { BotonEmpezar, NotaSinInstalar } from "./BotonesLlamado";
import { MaquetaConsentimientoMovil } from "./maquetas/MaquetaConsentimientoMovil";
import { MaquetaRevisionEscritorio } from "./maquetas/MaquetaRevisionEscritorio";

export function Hero() {
  return (
    <section aria-labelledby="hero-titulo" className="relative -mt-[68px] overflow-hidden pt-[68px]">
      <div aria-hidden="true" className="puntos desvanecer-abajo absolute inset-0" />
      <div className="contenedor relative flex flex-col items-center gap-8 pt-[clamp(48px,8vw,96px)] pb-[clamp(72px,9vw,120px)] text-center">
        <h1
          id="hero-titulo"
          className="m-0 max-w-[880px] animate-subir font-display text-[clamp(2.5rem,6.4vw,4.75rem)] leading-[1.02] font-medium tracking-[-0.035em] text-balance"
        >
          Saca una foto a la factura. Facturín deja los <span className="text-accent">datos listos</span>.
        </h1>
        <p className="m-0 max-w-[600px] animate-subir text-[clamp(1.0625rem,1.6vw,1.25rem)] leading-normal text-pretty text-ink2 [animation-delay:.12s]">
          Lee facturas y boletas desde el celular o el computador, revisa que los montos cuadren y guarda. Se lee en tu
          equipo cuando se puede, y en la nube solo con tu permiso.
        </p>
        <div className="flex animate-subir flex-wrap justify-center gap-3 [animation-delay:.24s]">
          <BotonEmpezar />
          <a
            href="#solucion"
            className="box-border flex h-16 items-center justify-center rounded-lg border border-border-strong bg-canvas px-7 text-[17px] font-medium hover:bg-paper"
          >
            Ver cómo funciona
          </a>
        </div>
        <NotaSinInstalar />
        <div className="relative flex w-full justify-center pt-6">
          <div className="max-[1040px]:hidden">
            <MaquetaRevisionEscritorio />
          </div>
          <div className="hidden max-[1040px]:block">
            <MaquetaConsentimientoMovil />
          </div>
          <div aria-hidden="true" className="absolute right-[max(0px,calc(50%-560px))] -bottom-11 aspect-square w-[clamp(130px,16vw,220px)]">
            <div className="absolute bottom-[11%] left-[12%] h-3.5 w-[76%] rounded-full bg-sol" />
            <MascotaSaluda />
          </div>
          <div
            aria-hidden="true"
            className="absolute -top-1 right-[max(0px,calc(50%-540px))] flex h-11 items-center gap-2 rounded-full border border-border bg-canvas pr-4 pl-3 text-sm font-medium shadow-elevado"
          >
            <span className="flex size-6 items-center justify-center rounded-full bg-ok-soft text-ok">
              <Check size={14} />
            </span>
            Leído en tu equipo
          </div>
        </div>
      </div>
    </section>
  );
}

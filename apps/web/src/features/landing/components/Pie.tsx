import { Marca } from "../../../components/brand/Logo";
import { URL_REPOSITORIO } from "../rutas";

export function Pie() {
  return (
    <footer className="border-t border-border">
      <div className="contenedor flex flex-wrap items-center justify-between gap-4 py-8">
        <Marca tamanoTexto="text-base" />
        <span className="text-[13px] leading-normal text-ink2">
          Código abierto, licencia Apache 2.0. Hecho en Chile para pymes y minimarkets.
        </span>
        <a
          href={URL_REPOSITORIO}
          className="flex h-11 items-center text-sm font-medium text-accent underline underline-offset-4"
        >
          Ver el código en GitHub
        </a>
      </div>
    </footer>
  );
}

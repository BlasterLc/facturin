import Link from "next/link";
import { Marca } from "../../../components/brand/Logo";
import { RUTA_APP, RUTA_LANDING } from "../rutas";

const ENLACES = [
  { href: "#problema", texto: "El problema" },
  { href: "#solucion", texto: "Cómo funciona" },
] as const;

export function Encabezado() {
  return (
    <header className="contenedor sticky top-3 z-10">
      <div className="vidrio mx-auto box-border flex h-14 max-w-[760px] items-center justify-between gap-4 rounded-full pr-2 pl-4 shadow-vidrio">
        <Link href={RUTA_LANDING} aria-label="Facturín" className="rounded-full">
          <Marca />
        </Link>
        <nav aria-label="Secciones" className="flex items-center gap-1">
          {ENLACES.map((enlace) => (
            <a
              key={enlace.href}
              href={enlace.href}
              className="hidden h-11 items-center px-3 text-sm font-medium whitespace-nowrap text-ink2 hover:text-accent min-[561px]:flex"
            >
              {enlace.texto}
            </a>
          ))}
          <Link
            href={RUTA_APP}
            className="flex h-10 items-center rounded-full bg-ink px-4 text-sm font-medium text-white hover:bg-ink-hover"
          >
            Empezar
          </Link>
        </nav>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { Marca } from "../../../components/brand/Logo";
import { SelectorIdioma } from "../../app/components/SelectorIdioma";
import { useTextosPortada } from "../hooks/useTextosPortada";
import { RUTA_APP, RUTA_LANDING } from "../rutas";

export function Encabezado() {
  const { t } = useTextosPortada();
  const enlaces = [
    { href: "#problema", texto: t.encabezado.problema },
    { href: "#solucion", texto: t.encabezado.solucion },
    { href: "#gestion", texto: t.encabezado.gestion },
  ];
  return (
    <header className="contenedor sticky top-3 z-10">
      <div className="vidrio mx-auto box-border flex h-14 max-w-[860px] items-center justify-between gap-4 rounded-full pr-2 pl-4 shadow-vidrio">
        <Link href={RUTA_LANDING} aria-label={t.encabezado.marca} className="rounded-full">
          <Marca />
        </Link>
        <nav aria-label={t.encabezado.secciones} className="flex items-center gap-1">
          {enlaces.map((enlace) => (
            <a
              key={enlace.href}
              href={enlace.href}
              className="hidden h-11 items-center px-3 text-sm font-medium whitespace-nowrap text-ink2 hover:text-accent min-[700px]:flex"
            >
              {enlace.texto}
            </a>
          ))}
          <span className="mx-1 shrink-0">
            <SelectorIdioma />
          </span>
          <Link
            href={RUTA_APP}
            className="flex h-10 items-center rounded-full bg-ink px-4 text-sm font-medium text-white hover:bg-ink-hover"
          >
            {t.encabezado.empezar}
          </Link>
        </nav>
      </div>
    </header>
  );
}

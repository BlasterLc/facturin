"use client";

import { CreditCard, History, ScanLine } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Marca } from "../../../components/brand/Logo";
import { useAbiertaComoApp } from "../hooks/useAbiertaComoApp";
import { useIrAEscanear } from "../hooks/useIrAEscanear";
import { useTextos } from "../hooks/useTextos";
import { destinoMarca } from "../logica/navegacion";
import { RUTA_ESCANEAR, RUTA_HISTORIAL, RUTA_PAGOS } from "../rutas";
import { SelectorIdioma } from "./SelectorIdioma";

export type Seccion = "escanear" | "historial" | "pagos";

const SECCIONES = [
  { clave: "escanear", href: RUTA_ESCANEAR, Icono: ScanLine },
  { clave: "historial", href: RUTA_HISTORIAL, Icono: History },
  { clave: "pagos", href: RUTA_PAGOS, Icono: CreditCard },
] as const;

/**
 * Marco de las pantallas de gestión. En escritorio, una barra superior con la marca, la navegación
 * y el selector de idioma; en el celular, la navegación va abajo, en una barra opaca, y el
 * selector arriba a la derecha. `navegacion: "marca"` deja solo la marca (lecturas en curso) y
 * `"ninguna"` la quita (revisión, que tiene sus propias acciones). `sinBarraInferior` quita solo la
 * navegación inferior del celular, para pantallas con su propia barra de acciones abajo.
 */
export function Marco({
  seccion,
  navegacion = "completa",
  sinBarraInferior = false,
  children,
}: {
  seccion: Seccion;
  navegacion?: "completa" | "marca" | "ninguna";
  sinBarraInferior?: boolean;
  children: ReactNode;
}) {
  const { t } = useTextos();
  const irAEscanear = useIrAEscanear();
  const comoApp = useAbiertaComoApp();
  const marca = { href: destinoMarca(comoApp), etiqueta: comoApp ? t.navegacion.escanear : t.navegacion.portada };
  const conNavegacion = navegacion === "completa";
  const conBarraInferior = conNavegacion && !sinBarraInferior;
  return (
    <div className="flex min-h-dvh flex-col">
      {navegacion !== "ninguna" && (
        <header className="hidden h-16 shrink-0 items-center gap-8 border-b border-border bg-canvas px-12 md:flex">
          <Link href={marca.href} aria-label={marca.etiqueta} onClick={irAEscanear} className="rounded-lg">
            <Marca tamanoTexto="text-xl" />
          </Link>
          {conNavegacion && (
            <nav aria-label={t.navegacion.principal} className="flex items-center gap-1">
              {SECCIONES.map((s) => (
                <Link
                  key={s.clave}
                  href={s.href}
                  onClick={s.clave === "escanear" ? irAEscanear : undefined}
                  aria-current={s.clave === seccion ? "page" : undefined}
                  className={`flex h-10 items-center rounded-lg px-3 text-sm font-medium ${
                    s.clave === seccion ? "bg-accent-soft text-accent-strong" : "text-ink2 hover:bg-paper"
                  }`}
                >
                  {t.navegacion[s.clave]}
                </Link>
              ))}
            </nav>
          )}
          {conNavegacion && (
            <div className="ml-auto">
              <SelectorIdioma />
            </div>
          )}
        </header>
      )}

      {conNavegacion && (
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 md:hidden">
          <Link href={marca.href} aria-label={marca.etiqueta} onClick={irAEscanear} className="rounded-lg">
            <Marca tamanoTexto="text-xl" />
          </Link>
          <SelectorIdioma />
        </header>
      )}

      <main className="flex-1">
        <div className={conBarraInferior ? "pb-28 md:pb-0" : undefined}>{children}</div>
      </main>

      {conBarraInferior && (
        <nav
          aria-label={t.navegacion.principal}
          className="bg-canvas fixed inset-x-4 bottom-4 z-20 grid grid-cols-3 gap-2 rounded-2xl p-2 shadow-vidrio md:hidden"
        >
          {SECCIONES.map(({ clave, href, Icono }) => (
            <Link
              key={clave}
              href={href}
              onClick={clave === "escanear" ? irAEscanear : undefined}
              aria-current={clave === seccion ? "page" : undefined}
              className={`flex h-12 items-center justify-center gap-2 rounded-xl text-[15px] font-medium ${
                clave === seccion ? "bg-accent-soft text-accent-strong" : "text-ink2"
              }`}
            >
              <Icono size={20} aria-hidden="true" />
              {t.navegacion[clave]}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

export function Contenido({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mx-auto flex w-full max-w-[1200px] flex-col px-4 pt-4 md:px-12 md:pt-12 md:pb-12 ${className}`}>{children}</div>
  );
}

export function Titulo({ children }: { children: ReactNode }) {
  return (
    <h1 className="font-display text-[36px] leading-[1.08] font-medium tracking-[-0.02em] text-balance md:text-[40px] md:leading-[1.05]">
      {children}
    </h1>
  );
}

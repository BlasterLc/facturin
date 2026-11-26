"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useTextosPortada } from "../hooks/useTextosPortada";
import { RUTA_APP } from "../rutas";

export function BotonEmpezar() {
  const { t } = useTextosPortada();
  return (
    <Link
      href={RUTA_APP}
      className="box-border flex h-16 items-center justify-center gap-3 rounded-lg bg-ink px-8 text-[17px] font-medium whitespace-nowrap text-white hover:bg-ink-hover"
    >
      {t.llamado.empezar}
      <ArrowRight size={24} aria-hidden="true" />
    </Link>
  );
}

export function NotaSinInstalar() {
  const { t } = useTextosPortada();
  return <span className="text-sm text-ink2">{t.llamado.sinInstalar}</span>;
}

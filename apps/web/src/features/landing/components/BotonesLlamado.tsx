import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { RUTA_APP } from "../rutas";

export function BotonEmpezar() {
  return (
    <Link
      href={RUTA_APP}
      className="box-border flex h-16 items-center justify-center gap-3 rounded-lg bg-ink px-8 text-[17px] font-medium whitespace-nowrap text-white hover:bg-ink-hover"
    >
      Empezar a usar Facturín
      <ArrowRight size={24} aria-hidden="true" />
    </Link>
  );
}

export function NotaSinInstalar() {
  return <span className="text-sm text-ink2">Funciona directo en el navegador, sin instalar nada.</span>;
}

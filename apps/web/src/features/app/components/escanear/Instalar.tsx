"use client";

import { Download, Share } from "lucide-react";
import { useInstalacion } from "../../hooks/useInstalacion";
import { useTextos } from "../../hooks/useTextos";
import { Boton } from "../ui";

/** El botón "Instalar app" o, en iPhone, cómo hacerlo. No muestra nada si ya está instalada. */
export function Instalar() {
  const { estado, instalar } = useInstalacion();
  const { t } = useTextos();

  if (estado === "boton") {
    return (
      <Boton onClick={instalar} className="self-start">
        <Download size={16} aria-hidden="true" />
        {t.pwa.instalar}
      </Boton>
    );
  }
  if (estado === "ios") {
    return (
      <p className="flex items-start gap-2 text-[13px] leading-normal text-ink2">
        <Share size={16} aria-hidden="true" className="mt-0.5" />
        <span>{t.pwa.instalarIOS}</span>
      </p>
    );
  }
  return null;
}

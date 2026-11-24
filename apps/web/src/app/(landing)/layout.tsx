import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CLASES_FUENTES } from "../fuentes";
import "./landing.css";

export const metadata: Metadata = {
  title: "Facturín: lee tus facturas y boletas con una foto",
  description:
    "Saca una foto a la factura y Facturín deja los datos listos. Se lee en tu equipo cuando se puede, y en la nube solo con tu permiso.",
};

export default function LandingLayout({ children }: { children: ReactNode }) {
  return <div className={`landing ${CLASES_FUENTES}`}>{children}</div>;
}

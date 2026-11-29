import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ConfigRemota } from "../../features/app/components/ConfigRemota";
import { RegistroServiceWorker } from "../../features/app/components/RegistroServiceWorker";
import { CLASES_FUENTES } from "../fuentes";
import "./app.css";

export const metadata: Metadata = {
  title: "Facturín",
  description: "Lee tus facturas y boletas con una foto. En tu equipo cuando se puede, y en la nube solo con tu permiso.",
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`app ${CLASES_FUENTES}`}>
      <ConfigRemota />
      <RegistroServiceWorker />
      {children}
    </div>
  );
}

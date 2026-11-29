import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ConfigRemota } from "../../features/app/components/ConfigRemota";
import { RegistroServiceWorker } from "../../features/app/components/RegistroServiceWorker";
import { CLASES_FUENTES } from "../fuentes";
import "./app.css";

export const metadata: Metadata = {
  title: "Facturín",
  description: "Read your invoices and receipts from a photo. On your device when possible, and in the cloud only with your permission.",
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

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CLASES_FUENTES } from "../fuentes";
import "./landing.css";

export const metadata: Metadata = {
  title: "Facturín: read your invoices and receipts from a photo",
  description:
    "Take a photo of the invoice and Facturín leaves the data ready. It reads on your device when it can, and in the cloud only with your permission.",
};

export default function LandingLayout({ children }: { children: ReactNode }) {
  return <div className={`landing ${CLASES_FUENTES}`}>{children}</div>;
}

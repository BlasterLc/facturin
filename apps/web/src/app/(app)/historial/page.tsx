import type { Metadata } from "next";
import { Historial } from "../../../features/app/components/historial/Historial";

export const metadata: Metadata = { title: "History · Facturín" };

export default function PaginaHistorial() {
  return <Historial />;
}

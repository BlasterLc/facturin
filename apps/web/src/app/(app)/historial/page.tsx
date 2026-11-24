import type { Metadata } from "next";
import { Historial } from "../../../features/app/components/historial/Historial";

export const metadata: Metadata = { title: "Historial · Facturín" };

export default function PaginaHistorial() {
  return <Historial />;
}

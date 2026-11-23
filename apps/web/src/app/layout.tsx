import type { Metadata } from "next";
import { Geist_Mono, Inter, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: "500", variable: "--font-jakarta", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], weight: "400", variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Facturín: lee tus facturas y boletas con una foto",
  description:
    "Saca una foto a la factura y Facturín deja los datos listos. Se lee en tu equipo cuando se puede, y en la nube solo con tu permiso.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL" className={`${inter.variable} ${jakarta.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}

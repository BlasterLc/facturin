import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Facturín",
  description: "Lectura de facturas y boletas con IA local primero",
  icons: { apple: "/icons/icono-apple-180.png" },
  appleWebApp: { capable: true, title: "Facturín" }
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

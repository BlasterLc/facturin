import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { CapturaInstalacion } from "../components/pwa/CapturaInstalacion";
import "./globals.css";

export const metadata: Metadata = {
  title: "Facturín",
  description: "Reads invoices and receipts on your device first, and in the cloud only with your permission",
  icons: { apple: "/icons/icono-apple-180.png" },
  appleWebApp: { capable: true, title: "Facturín" }
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <CapturaInstalacion />
        {children}
      </body>
    </html>
  );
}

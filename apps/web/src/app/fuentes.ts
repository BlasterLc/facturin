import { Geist_Mono, Inter, Plus_Jakarta_Sans } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: "500", variable: "--font-jakarta", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], weight: "400", variable: "--font-geist-mono", display: "swap" });

export const CLASES_FUENTES = `${inter.variable} ${jakarta.variable} ${geistMono.variable}`;

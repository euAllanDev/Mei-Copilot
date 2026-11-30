import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import "./globals.css";
import { RegistrarSW } from "./registrar-sw";

const inst = Instrument_Sans({ subsets: ["latin"], variable: "--font-inst", display: "swap" });

export const metadata: Metadata = {
  title: "Copiloto do MEI",
  description: "O caderninho do fiado, agora no celular.",
  appleWebApp: { capable: true, title: "Copiloto", statusBarStyle: "default" },
  icons: { icon: "/icons/icone-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#111b40",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={inst.variable}>
      <body>
        {children}
        <RegistrarSW />
      </body>
    </html>
  );
}

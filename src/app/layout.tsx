import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { JUNTA } from "@/lib/junta";

export const metadata: Metadata = {
  title: {
    default: `${JUNTA.nombreCorto} · Plataforma virtual de afiliados`,
    template: `%s · ${JUNTA.nombreCorto}`,
  },
  description:
    `Plataforma virtual de la Junta de Acción Comunal ${JUNTA.nombreCorto}: consulta tu afiliación y descarga tu certificado desde el celular o el computador.`,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b2c6f",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-100 text-slate-900 antialiased">
        <SiteHeader />
        <main className="min-h-[70vh]">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Lexend, Nunito_Sans } from "next/font/google";
import ClosureNotice from "@/components/ClosureNotice";
import "./globals.css";

const lexend = Lexend({
  variable: "--font-lexend",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});
const nunitoSans = Nunito_Sans({
  variable: "--font-nunito-sans",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: "MF Kinesiología Activa · Turnos y ubicación",
  description:
    "Rehabilitación y kinesiología con atención personalizada en MF Kinesiología Activa, Villa Mercedes, San Luis. Sacá tu turno y te lo confirmamos por WhatsApp.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className={`${lexend.variable} ${nunitoSans.variable}`}>
        <ClosureNotice />
        {children}
      </body>
    </html>
  );
}

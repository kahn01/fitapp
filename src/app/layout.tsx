import "@fontsource-variable/manrope";
import type { Metadata } from "next";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "FitApp | Günlük takip",
  description: "Antrenmanını, beslenmeni ve gelişimini tek bir yerde takip et.",
  applicationName: "FITAPP",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body>
        <BottomNav />
        {children}
      </body>
    </html>
  );
}

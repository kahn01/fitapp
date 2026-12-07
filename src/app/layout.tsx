import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FitApp | Beslenmeni keşfet",
  description: "Kalori, makro ve mikro besin takibini tek yerde yönet.",
  applicationName: "FitApp"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="tr"><body>{children}</body></html>;
}
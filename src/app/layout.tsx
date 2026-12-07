import type { Metadata } from "next";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "FitApp | Beslenmeni keşfet",
  description: "Kalori, makro ve mikro besin takibini tek yerde yönet.",
  applicationName: "FitApp"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="tr"><body>{children}<BottomNav /></body></html>;
}
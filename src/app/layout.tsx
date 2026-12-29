import "@fontsource-variable/manrope";
import { InstallProvider } from "@/components/InstallProvider";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./sports.css";
import { BottomNav } from "@/components/BottomNav";

export const viewport: Viewport = {
  themeColor: "#0c0e10",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "FitApp | Günlük takip",
  description: "Antrenmanını, beslenmeni ve gelişimini tek bir yerde takip et.",
  applicationName: "FitApp",
  appleWebApp: { capable: true, title: "FitApp", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body>
        <InstallProvider>
          <BottomNav />
          {children}
        </InstallProvider>
      </body>
    </html>
  );
}

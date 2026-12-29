"use client";
import { createContext, useEffect, useState } from "react";
type Prompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
export const InstallContext = createContext<{ installed: boolean; install?: () => Promise<void> }>({
  installed: false,
});
export function InstallProvider({ children }: { children: React.ReactNode }) {
  const [event, hold] = useState<Prompt>();
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)");
    const complete = () => {
      hold(undefined);
      setInstalled(true);
    };
    const update = () =>
      setInstalled(
        standalone.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
      );
    const capture = (e: Event) => {
      e.preventDefault();
      hold(e as Prompt);
    };
    update();
    window.addEventListener("appinstalled", complete);
    window.addEventListener("beforeinstallprompt", capture);
    standalone.addEventListener("change", update);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }
    return () => {
      window.removeEventListener("appinstalled", complete);
      window.removeEventListener("beforeinstallprompt", capture);
      standalone.removeEventListener("change", update);
    };
  }, []);
  async function install() {
    if (!event) return;
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === "accepted") setInstalled(true);
    } finally {
      hold(undefined);
    }
  }
  return (
    <InstallContext.Provider value={{ installed, install: event ? install : undefined }}>
      {children}
    </InstallContext.Provider>
  );
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "FitApp · Spor ve beslenme",
    short_name: "FitApp",
    description: "Antrenmanlarını, adımlarını ve beslenmeni takip et. Dot ile gününü planla.",
    lang: "tr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0c0e10",
    theme_color: "#0c0e10",
    categories: ["fitness", "health", "lifestyle"],
    icons: [
      { src: "/icons/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Antrenman ekle", url: "/training" },
      { name: "Dot ile konuş", url: "/coach" },
      { name: "Adımlarım", url: "/health" },
      { name: "Öğün ekle", url: "/food/add" },
    ],
  };
}

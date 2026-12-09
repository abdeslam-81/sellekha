import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sellekha",
    short_name: "Sellekha",
    description: "Pièces détachées auto en Algérie : magasins, mécaniciens, livreurs et clients.",
    start_url: "/",
    display: "standalone",
    background_color: "#16161A",
    theme_color: "#16161A",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}

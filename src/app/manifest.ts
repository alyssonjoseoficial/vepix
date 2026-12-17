import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VePix — Lojas Virtuais",
    short_name: "VePix",
    description:
      "Acesse suas lojas favoritas escaneadas por QR Code e compre rápido pelo celular.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#0f172a",
    theme_color: "#2563eb",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/vepix_logo.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/vepix_logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

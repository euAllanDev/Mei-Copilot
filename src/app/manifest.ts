import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Copiloto do MEI",
    short_name: "Copiloto",
    description: "O caderninho do fiado, agora no celular.",
    start_url: "/inicio",
    display: "standalone",
    background_color: "#fbfaf7",
    theme_color: "#111b40",
    lang: "pt-BR",
    icons: [
      { src: "/icons/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

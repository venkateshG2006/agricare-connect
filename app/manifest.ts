import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AgriCare Connect",
    short_name: "AgriCare",
    description: "AI-assisted crop planning and farm tools for Indian farmers.",
    start_url: "/overview",
    scope: "/",
    display: "standalone",
    background_color: "#f8f6ed",
    theme_color: "#245a3a",
    icons: [
      {
        src: "/icons/agricare-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/agricare-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/agricare-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/agricare-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}

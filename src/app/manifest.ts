import type { MetadataRoute } from "next";

// Lets brothers "Add to Home Screen" and get an app icon (the crest) that opens full-screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rho Tau Chapter Hub",
    short_name: "Rho Tau",
    description: "Delta Sigma Pi · Rho Tau chapter hub",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f4f9",
    theme_color: "#330066",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

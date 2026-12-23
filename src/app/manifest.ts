import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Focusly",
    short_name: "Focusly",
    description: "Plan your studies, manage tasks, and stay focused with Focusly.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    // The night page colour (--fx-bg), so the splash screen flows into the app.
    background_color: "#060809",
    theme_color: "#060809",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

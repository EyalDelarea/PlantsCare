import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "גינת המרפסת",
    short_name: "המרפסת",
    description: "לוח ניטור צמחי מרפסת בעברית וב-RTL",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f6f2eb",
    theme_color: "#c4510e",
    lang: "he",
    dir: "rtl",
    categories: ["productivity", "lifestyle", "utilities"],
    icons: [
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "סקירה",
        short_name: "סקירה",
        url: "/dashboard",
      },
      {
        name: "בדיקה חדשה",
        short_name: "בדיקה",
        url: "/logs/new",
      },
    ],
  };
}

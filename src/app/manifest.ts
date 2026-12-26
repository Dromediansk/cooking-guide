import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dnes",
    name: "Jedálniček",
    short_name: "Jedálniček",
    description: "Týždenný plán jedál a jeden nákupný zoznam pre celú domácnosť.",
    lang: "sk",
    start_url: "/dnes",
    scope: "/",
    display: "standalone",
    background_color: "#f3f5fb",
    theme_color: "#8e1753",
    icons: [
      { src: "/ikony/192.png", sizes: "192x192", type: "image/png" },
      { src: "/ikony/512.png", sizes: "512x512", type: "image/png" },
      { src: "/ikony/512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Nákup", url: "/nakup" }],
  };
}

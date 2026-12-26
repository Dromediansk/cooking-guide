import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // The identity of already installed apps. Never change it, even though the address is now /today.
    id: "/dnes",
    name: "Jedálniček",
    short_name: "Jedálniček",
    description: "Týždenný plán jedál a jeden nákupný zoznam pre celú domácnosť.",
    lang: "sk",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    background_color: "#f3f5fb",
    theme_color: "#8e1753",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Nákup", url: "/shopping" }],
  };
}

import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

// Atkinson is designed for legibility, which suits a list read in a shop.
const text = Atkinson_Hyperlegible_Next({ subsets: ["latin", "latin-ext"], variable: "--font-text", display: "swap", adjustFontFallback: false });
const display = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Jedálniček", template: "%s | Jedálniček" },
  description: "Týždenný plán jedál a jeden nákupný zoznam pre celú domácnosť.",
  applicationName: "Jedálniček",
  appleWebApp: { capable: true, title: "Jedálniček", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5fb" },
    { media: "(prefers-color-scheme: dark)", color: "#17141f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sk" className={`${text.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}

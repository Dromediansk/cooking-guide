import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { localPatterns: [{ pathname: "/meals/**", search: "" }] },
  // The original Slovak addresses: sent invites and emails, bookmarks and installed apps still use them.
  redirects: async () => [
    ["/dnes", "/today"],
    ["/tyzden", "/week"],
    ["/nakup", "/shopping"],
    ["/domacnost/clen/novy", "/household/member/new"],
    ["/domacnost/clen/:id", "/household/member/:id"],
    ["/domacnost/rozvrh", "/household/schedule"],
    ["/domacnost", "/household"],
    ["/pozvanka/:token", "/invite/:token"],
    ["/prihlasenie", "/sign-in"],
    ["/vitajte", "/welcome"],
    ["/auth/potvrdit", "/auth/confirm"],
  ].map(([source, destination]) => ({ source: source!, destination: destination!, permanent: true })),
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
    // Tokens in the URL must not leak in the Referer header.
    { source: "/(invite|pozvanka|auth)/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};
export default config;

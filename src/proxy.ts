import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/env";

const PUBLIC = ["/prihlasenie", "/auth/potvrdit", "/offline"];

/** Obnoví prihlásenie a neprihláseného pošle na prihlásenie. Prístup k dátam aj tak stráži RLS. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all) => {
        for (const { name, value } of all) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of all) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;
  if (data?.claims || PUBLIC.includes(pathname)) return response;

  const url = request.nextUrl.clone();
  url.pathname = "/prihlasenie";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
  const redirect = NextResponse.redirect(url);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  // Bez statických súborov, ikon, service workera a API (to má vlastné overenie).
  matcher: ["/((?!api/|_next/static|_next/image|ikony/|jedla/|sw\\.js|manifest\\.webmanifest|favicon\\.ico|icon|apple-icon).*)"],
};

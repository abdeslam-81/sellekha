import { NextResponse, type NextRequest } from "next/server";

const LOCALES = ["fr", "ar", "en"];

/** Redirige les adresses sans langue (/, /magasin…) vers /fr, /ar ou /en. */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split("/")[1];
  if (LOCALES.includes(first)) return NextResponse.next();

  const saved = req.cookies.get("sk_lang")?.value;
  const accept = req.headers.get("accept-language") || "";
  const guess = saved && LOCALES.includes(saved) ? saved : /^ar\b/i.test(accept) ? "ar" : /^en\b/i.test(accept) ? "en" : "fr";
  const url = req.nextUrl.clone();
  url.pathname = `/${guess}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next|api|favicon|icons|sw\\.js|manifest\\.webmanifest|.*\\..*).*)"],
};

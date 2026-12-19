import { NextResponse, type NextRequest } from "next/server";

import {
  hasLocale,
  LANG_COOKIE,
  LANG_COOKIE_MAX_AGE,
} from "@/lib/i18n/locales";
import { pickLocale } from "@/lib/i18n/negotiate";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const locale = pickLocale({
      cookie: request.cookies.get(LANG_COOKIE)?.value,
      acceptLanguage: request.headers.get("accept-language"),
    });
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}`;
    return NextResponse.rewrite(url);
  }

  const exactLocale = pathname.slice(1);
  if (hasLocale(exactLocale)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    const response = NextResponse.redirect(url, 307);
    response.cookies.set(LANG_COOKIE, exactLocale, {
      path: "/",
      maxAge: LANG_COOKIE_MAX_AGE,
      sameSite: "lax",
    });
    return response;
  }

  const firstSegment = pathname.split("/")[1] ?? "";
  if (hasLocale(firstSegment)) {
    return NextResponse.next();
  }

  // Un segmento [lang] inválido cae al 404 incorporado de Next en lugar de global-not-found.tsx.
  return NextResponse.rewrite(new URL("/_not-found", request.url));
}

export const config = {
  matcher: ["/((?!_next/|.*\\..*).*)"],
};

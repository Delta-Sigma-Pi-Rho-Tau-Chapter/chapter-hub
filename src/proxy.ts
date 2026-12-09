import { NextResponse, type NextRequest } from "next/server";

// First line of defense: no login cookie, no pages. Every page and action still checks
// the cookie's signature itself (see src/lib/session.ts), so this is only a fast redirect.
export function proxy(request: NextRequest) {
  if (!request.cookies.has("rt_session")) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    // Remember where they were going (e.g. a QR check-in link) for after sign-in.
    const { pathname, search } = request.nextUrl;
    if (pathname !== "/") {
      response.cookies.set("rt_next", pathname + search, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 900 });
    }
    return response;
  }
  // Pass the page being opened along, so the PIN screen can come straight back to it.
  const headers = new Headers(request.headers);
  headers.set("x-rt-path", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // Not behind the sign-in: the login pages, static files, app icons, link-preview image,
  // the calendar feed (/calendar.ics checks its own secret key, since phone calendars can't sign in),
  // email settings (opened from a link in an email; checks its own key) and the daily email job (checks CRON_SECRET).
  matcher: [
    "/((?!login|_next/static|_next/image|favicon.ico|crest.jpg|gallery/|icon-|apple-icon|opengraph-image|manifest.webmanifest|calendar.ics|email-settings|api/cron).*)",
  ],
};

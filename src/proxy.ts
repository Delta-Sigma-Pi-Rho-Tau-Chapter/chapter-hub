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
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|_next/static|_next/image|favicon.ico|crest.jpg|gallery/).*)"],
};

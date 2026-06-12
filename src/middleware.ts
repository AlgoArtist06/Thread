import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

// Optimistic redirect based on the session cookie's presence only — the
// cookie is not validated here. Every protected page and tRPC procedure
// still verifies the session against the database.
export function middleware(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);
  const { pathname } = request.nextUrl;

  const protectedPrefixes = [
    "/chat",
    "/inbox",
    "/calendar",
    "/focus",
    "/settings",
  ];
  if (
    !sessionCookie &&
    protectedPrefixes.some((prefix) => pathname.startsWith(prefix))
  ) {
    return NextResponse.redirect(new URL("/signin", request.url));
  }

  if (sessionCookie && (pathname === "/signin" || pathname === "/signup")) {
    return NextResponse.redirect(new URL("/chat", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/chat/:path*",
    "/chat",
    "/inbox/:path*",
    "/inbox",
    "/calendar/:path*",
    "/calendar",
    "/focus",
    "/settings",
    "/signin",
    "/signup",
  ],
};

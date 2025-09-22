import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// Paths that should be publicly accessible (no auth required)
const PUBLIC_PATHS = [
  "/signin",
  "/api/auth/",
  "/_next/",
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
  "/public/",
  "/assets/",
  "/images/",
  "/icons/",
];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some((p) => pathname.startsWith(p));
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // Allow NextAuth routes without token
  if (pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  // Check JWT (same secret as NextAuth)
  const token = await getToken({ req });
  if (!token) {
    const url = req.nextUrl.clone();
    url.pathname = "/signin";
    url.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Run on all routes except static files
    "/((?!.+\\.\
      (?:css|js|map|ico|png|jpg|jpeg|gif|svg|webp|woff|woff2|ttf)\
    $).*)",
  ],
};

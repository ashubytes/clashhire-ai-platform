/**
 * Next.js middleware — protects /dashboard, /coding-clash/room, and /api/admin routes.
 * Unauthenticated users are redirected to /login.
 * Authenticated users visiting /login or /register are redirected to /dashboard.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/session";

const PROTECTED_PATHS = ["/dashboard", "/coding-clash/room", "/recruiter", "/admin"];
const ADMIN_API_PATHS = ["/api/admin"];
const AUTH_ONLY_PATHS = ["/login", "/register"];

function normalizeOrigin(value: string | null | undefined) {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function requestOrigin(req: NextRequest) {
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || req.headers.get("host");
  const protocol = forwardedProto || req.nextUrl.protocol.replace(/:$/, "");
  return host ? `${protocol}://${host}` : req.nextUrl.origin;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isProtected = PROTECTED_PATHS.some((p) => pathname.startsWith(p));
  const isAdminApi = ADMIN_API_PATHS.some((p) => pathname.startsWith(p));
  const isAuthPage = pathname === "/login" || pathname.startsWith("/login/") || pathname === "/register";

  const session = await getSessionFromRequest(req);

  // Same-origin policy for cookie-authenticated API requests. Set APP_ORIGIN
  // when the app sits behind a reverse proxy with a public origin.
  if (pathname.startsWith("/api/")) {
    const origin = req.headers.get("origin");
    const expectedOrigins = [process.env.APP_ORIGIN, requestOrigin(req)]
      .map(normalizeOrigin)
      .filter((value): value is string => value !== null);
    const normalizedOrigin = normalizeOrigin(origin);
    if (origin && (!normalizedOrigin || !expectedOrigins.includes(normalizedOrigin))) {
      return NextResponse.json({ success: false, error: "Cross-origin request denied." }, { status: 403 });
    }
    if (req.method === "OPTIONS") {
      return new NextResponse(null, { status: 204, headers: {
        ...(origin ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", Vary: "Origin" } : {}),
        "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      } });
    }
  }

  // Redirect authenticated users away from login/register to their respective dashboard
  if (isAuthPage && session) {
    if (session.role === "ADMIN") return NextResponse.redirect(new URL("/admin", req.url));
    if (session.role === "RECRUITER") return NextResponse.redirect(new URL("/recruiter", req.url));
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  // Protect dashboard, recruiter, admin, and room pages with dedicated login redirects
  if (isProtected && !session) {
    let targetLogin = "/login/student";
    if (pathname.startsWith("/admin")) targetLogin = "/login/admin";
    else if (pathname.startsWith("/recruiter")) targetLogin = "/login/recruiter";
    const loginUrl = new URL(targetLogin, req.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/admin") && session && session.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }
  if (pathname.startsWith("/recruiter") && session && session.role === "STUDENT") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  // Admin API protection
  if (isAdminApi) {
    if (!session) {
      return NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 });
    }
    if (session.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Admin access required" }, { status: 403 });
    }
  }

  const response = NextResponse.next();
  if (pathname.startsWith("/api/") && req.headers.get("origin")) {
    response.headers.set("Access-Control-Allow-Origin", req.headers.get("origin")!);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Vary", "Origin");
  }
  // Sliding seven-day session: renew after activity once one day remains.
  if (session && pathname !== "/api/auth/logout" && session.exp - Math.floor(Date.now() / 1000) < 24 * 60 * 60) {
    const { createSession } = await import("@/lib/session");
    await createSession({ userId: session.userId, role: session.role, name: session.name, email: session.email }, response);
  }
  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/coding-clash/room/:path*",
    "/api/admin/:path*",
    "/api/auth/:path*",
    "/api/companies/:path*",
    "/api/jobs/:path*",
    "/api/drives/:path*",
    "/api/applications/:path*",
    "/api/rooms/:path*",
    "/api/matches/:path*",
    "/api/interview/:path*",
    "/api/dashboard/:path*",
    "/recruiter/:path*",
    "/admin/:path*",
    "/login",
    "/login/:path*",
    "/register",
  ],
};

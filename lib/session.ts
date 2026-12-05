/**
 * Lightweight cookie-based session layer.
 * No external auth library required.
 * Sessions are signed JWTs stored in an HttpOnly cookie.
 *
 * Usage (server components / API routes):
 *   const session = await getSession();   // null when logged out
 *   await createSession(userId, role);    // call after successful login
 *   await destroySession();               // call on logout
 */

import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE, signToken, verifyToken, type SessionPayload } from "@/lib/session-token";

export { SESSION_COOKIE_NAME };
export type { SessionPayload };
const COOKIE_NAME = SESSION_COOKIE_NAME;

// ─── Server-component helpers (use `cookies()` from next/headers) ─────────────

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export async function createSession(
  payload: Omit<SessionPayload, "iat" | "exp">,
  response: NextResponse
) {
  const token = await signToken(payload);
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
}

export async function destroySession(response: NextResponse) {
  response.cookies.set(COOKIE_NAME, "", { maxAge: 0, path: "/" });
}

// ─── Middleware helper (reads from NextRequest) ───────────────────────────────

export async function getSessionFromRequest(
  req: NextRequest
): Promise<SessionPayload | null> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyToken(token);
}

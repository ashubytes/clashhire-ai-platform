/**
 * POST /api/auth/logout
 * Clears the session cookie.
 */
import { NextResponse } from "next/server";
import { destroySession } from "@/lib/session";
import { ok } from "@/lib/api-response";

export async function POST() {
  const res = ok({ message: "Logged out successfully." });
  await destroySession(res);
  return res;
}

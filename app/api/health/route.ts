/**
 * GET /api/health
 * Returns application health including database connectivity status.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  let dbStatus: "ok" | "error" = "error";
  let dbError: string | null = null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = "ok";
  } catch (err) {
    dbError = err instanceof Error ? err.message : "Unknown database error";
  }

  const status = dbStatus === "ok" ? "ok" : "degraded";
  const httpStatus = dbStatus === "ok" ? 200 : 503;

  return NextResponse.json(
    {
      status,
      app: "ClashHire",
      version: "0.1.0",
      timestamp: new Date().toISOString(),
      checks: {
        database: { status: dbStatus, ...(dbError ? { error: dbError } : {}) },
        gemini: {
          configured: !!process.env.GEMINI_API_KEY,
          status: process.env.GEMINI_API_KEY ? "configured" : "not_configured",
        },
        judge0: {
          configured: !!(process.env.JUDGE0_BASE_URL && process.env.JUDGE0_API_KEY),
          status:
            process.env.JUDGE0_BASE_URL && process.env.JUDGE0_API_KEY
              ? "configured"
              : "not_configured",
        },
      },
    },
    { status: httpStatus }
  );
}

/**
 * GET /api/dashboard — returns real database stats for the authenticated user.
 */
import { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import { ok, serverError, unauthorized } from "@/lib/api-response";
import { getStudentDashboardData } from "@/lib/dashboard-data";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const data = await getStudentDashboardData(session.userId);
    return ok(data);
  } catch (err) {
    console.error("[dashboard GET]", err);
    return serverError();
  }
}

import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { forbidden, ok, serverError, unauthorized } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role !== "ADMIN") return forbidden("Admin access required.");
    const companies = await prisma.company.findMany({ orderBy: { createdAt: "desc" }, take: 100,
      include: { _count: { select: { jobs: true, memberships: true } } } });
    return ok({ companies });
  } catch (error) { console.error("[admin companies GET]", error); return serverError(); }
}

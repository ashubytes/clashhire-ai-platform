/**
 * GET /api/admin/stats — platform-wide stats (ADMIN only)
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { forbidden, ok, serverError, unauthorized } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role !== "ADMIN") return forbidden("Admin access required.");

    const [
      totalUsers,
      totalCompanies,
      totalJobs,
      totalApplications,
      totalRooms,
      totalMatches,
      recentUsers,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.company.count(),
      prisma.job.count(),
      prisma.application.count(),
      prisma.codingRoom.count(),
      prisma.match.count(),
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, name: true, email: true, role: true, createdAt: true },
      }),
    ]);

    const usersByRole = await prisma.user.groupBy({
      by: ["role"],
      _count: { role: true },
    });

    const jobsByStatus = await prisma.job.groupBy({
      by: ["status"],
      _count: { status: true },
    });

    return ok({
      stats: {
        totalUsers,
        totalCompanies,
        totalJobs,
        totalApplications,
        totalRooms,
        totalMatches,
      },
      usersByRole: Object.fromEntries(
        usersByRole.map((r: { role: string; _count: { role: number } }) => [r.role, r._count.role])
      ),
      jobsByStatus: Object.fromEntries(
        jobsByStatus.map((r: { status: string; _count: { status: number } }) => [r.status, r._count.status])
      ),
      recentUsers,
    });
  } catch (err) {
    console.error("[admin stats]", err);
    return serverError();
  }
}

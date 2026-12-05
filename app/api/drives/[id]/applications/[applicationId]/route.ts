import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { badRequest, forbidden, notFound, ok, serverError, unauthorized } from "@/lib/api-response";

type Params = { params: Promise<{ id: string; applicationId: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    const { id, applicationId } = await params;
    const drive = await prisma.recruitmentDrive.findUnique({ where: { id }, select: { companyId: true } });
    if (!drive) return notFound("Recruitment drive not found.");
    if (session.role === "STUDENT") return forbidden("Only recruiters can update applications.");
    if (session.role !== "ADMIN") {
      const membership = await prisma.companyMembership.findUnique({ where: { userId_companyId: { userId: session.userId, companyId: drive.companyId } } });
      if (!membership || membership.role === "VIEWER") return forbidden("You do not manage this drive.");
    }
    const parsed = z.object({ status: z.enum(["APPLIED", "SCREENING", "ASSESSMENT", "INTERVIEW", "OFFER", "REJECTED", "WITHDRAWN"]) }).safeParse(await req.json());
    if (!parsed.success) return badRequest("Invalid application status.");
    const result = await prisma.driveApplication.updateMany({ where: { id: applicationId, driveId: id }, data: { status: parsed.data.status } });
    if (!result.count) return notFound("Drive application not found.");
    return ok({ status: parsed.data.status });
  } catch (error) {
    console.error("[drive application PATCH]", error);
    return serverError();
  }
}

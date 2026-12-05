import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { notFound, ok, forbidden, serverError, unauthorized, badRequest } from "@/lib/api-response";

type Params = { params: Promise<{ id: string }> };

async function canManage(companyId: string, userId: string, role: string) {
  if (role === "ADMIN") return true;
  const membership = await prisma.companyMembership.findUnique({ where: { userId_companyId: { userId, companyId } } });
  return Boolean(membership && membership.role !== "VIEWER");
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(_req);
    const { id } = await params;
    const drive = await prisma.recruitmentDrive.findUnique({ where: { id }, include: {
      company: { select: { id: true, name: true, slug: true } },
      _count: { select: { applications: true } },
    } });
    if (!drive) return notFound("Recruitment drive not found.");
    const manager = Boolean(session && session.role !== "STUDENT" && await canManage(drive.companyId, session.userId, session.role));
    if (drive.status !== "OPEN" && !manager) return notFound("Recruitment drive not found.");
    const viewerApplication = session?.role === "STUDENT"
      ? await prisma.driveApplication.findUnique({ where: { driveId_candidateId: { driveId: id, candidateId: session.userId } }, select: { id: true, status: true } })
      : null;
    const applications = manager ? await prisma.driveApplication.findMany({
      where: { driveId: id }, include: { candidate: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "desc" }, take: 200,
    }) : undefined;
    const { accessKeyHash: _secret, ...publicDrive } = drive;
    return ok({ drive: { ...publicDrive, accessKeyRequired: true }, viewerApplication, applications });
  } catch (error) {
    console.error("[drive GET]", error);
    return serverError();
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    const { id } = await params;
    const drive = await prisma.recruitmentDrive.findUnique({ where: { id }, select: { id: true, companyId: true } });
    if (!drive) return notFound("Recruitment drive not found.");
    if (session.role === "STUDENT" || !(await canManage(drive.companyId, session.userId, session.role))) return forbidden("You do not manage this drive.");
    const parsed = z.object({ status: z.enum(["DRAFT", "OPEN", "CLOSED"]) }).safeParse(await req.json());
    if (!parsed.success) return badRequest("Status must be DRAFT, OPEN, or CLOSED.");
    const updated = await prisma.recruitmentDrive.update({ where: { id }, data: { status: parsed.data.status }, include: { company: { select: { id: true, name: true } }, _count: { select: { applications: true } } } });
    return ok({ drive: updated });
  } catch (error) {
    console.error("[drive PATCH]", error);
    return serverError();
  }
}

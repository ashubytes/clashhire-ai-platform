import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { recruitmentDriveSchema } from "@/lib/validation";
import { CODING_PROBLEMS } from "@/lib/coding-problems";
import { cleanText } from "@/lib/sanitize";
import { hashDriveAccessKey } from "@/lib/drive-access-key";
import { badRequest, created, forbidden, ok, serverError, unauthorized } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    const companyId = req.nextUrl.searchParams.get("companyId");
    const canSeeDrafts = Boolean(session && session.role !== "STUDENT" && companyId);
    if (canSeeDrafts && session!.role !== "ADMIN") {
      const membership = await prisma.companyMembership.findUnique({ where: { userId_companyId: { userId: session!.userId, companyId: companyId! } } });
      if (!membership || membership.role === "VIEWER") return forbidden("You do not manage this company's drives.");
    }
    const drives = await prisma.recruitmentDrive.findMany({
      where: canSeeDrafts && companyId ? { companyId } : { status: "OPEN" },
      include: { company: { select: { id: true, name: true, slug: true } }, _count: { select: { applications: true } } },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
    });
    return ok({ drives: drives.map(({ accessKeyHash: _secret, ...drive }) => ({ ...drive, accessKeyRequired: true })) });
  } catch (error) {
    console.error("[drives GET]", error);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role === "STUDENT") return forbidden("Only recruiters can create recruitment drives.");
    const body = await req.json();
    const companyId = z.string().cuid().safeParse(body.companyId);
    if (!companyId.success) return badRequest("A valid companyId is required.");
    const parsed = recruitmentDriveSchema.safeParse(body);
    if (!parsed.success) return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    const invalidQuestion = parsed.data.codingQuestionSlugs.find((slug) => !CODING_PROBLEMS.some((problem) => problem.slug === slug));
    if (invalidQuestion) return badRequest(`Unknown coding question: ${invalidQuestion}`);
    if (session.role !== "ADMIN") {
      const membership = await prisma.companyMembership.findUnique({ where: { userId_companyId: { userId: session.userId, companyId: companyId.data } } });
      if (!membership || membership.role === "VIEWER") return forbidden("You do not manage this company.");
    }
    const data = parsed.data;
    const drive = await prisma.recruitmentDrive.create({
      data: {
        companyId: companyId.data,
        createdById: session.userId,
        title: cleanText(data.title),
        roleTitle: cleanText(data.roleTitle),
        description: cleanText(data.description),
        location: data.location ? cleanText(data.location) : null,
        status: data.status,
        accessKeyHash: hashDriveAccessKey(data.accessKey).toString("hex"),
        opensAt: data.opensAt ? new Date(data.opensAt) : null,
        closesAt: data.closesAt ? new Date(data.closesAt) : null,
        codingQuestionSlugs: data.codingQuestionSlugs,
        behavioralQuestions: data.behavioralQuestions.map(cleanText),
      },
      include: { company: { select: { id: true, name: true, slug: true } }, _count: { select: { applications: true } } },
    });
    const { accessKeyHash: _secret, ...publicDrive } = drive;
    return created({ drive: { ...publicDrive, accessKeyRequired: true } });
  } catch (error) {
    console.error("[drives POST]", error);
    return serverError();
  }
}

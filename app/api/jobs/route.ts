/**
 * GET  /api/jobs           — list published jobs (public) or all jobs for recruiter
 * POST /api/jobs           — create a job (RECRUITER/ADMIN only)
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { jobSchema } from "@/lib/validation";
import { cleanText, cleanTextList } from "@/lib/sanitize";
import { z } from "zod";
import {
  badRequest, created, forbidden, ok, serverError, unauthorized,
} from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.toLowerCase() ?? "";
    const companyId = searchParams.get("companyId");
    const status = searchParams.get("status");

    // Recruiters viewing their own company's jobs see all statuses
    const isRecruiter = session && session.role !== "STUDENT";

    if (isRecruiter && companyId && session.role !== "ADMIN") {
      const membership = await prisma.companyMembership.findUnique({ where: { userId_companyId: { userId: session.userId, companyId } } });
      if (!membership) return forbidden("You are not a member of this company.");
    }

    const jobs = await prisma.job.findMany({
      where: {
        ...(isRecruiter && companyId ? { companyId } : { status: (status as never) ?? "PUBLISHED" }),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        company: { select: { id: true, name: true, slug: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { publishedAt: "desc" },
      take: 50,
    });

    return ok({ jobs });
  } catch (err) {
    console.error("[jobs GET]", err);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role === "STUDENT") return forbidden("Only recruiters can create jobs.");

    const body = await req.json();
    const parsed = jobSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const companyIdResult = z.string().cuid().safeParse(body.companyId);
    if (!companyIdResult.success) return badRequest("A valid companyId is required.");
    const companyId = companyIdResult.data;

    // Verify recruiter belongs to this company
    if (session.role !== "ADMIN") {
      const membership = await prisma.companyMembership.findUnique({
        where: { userId_companyId: { userId: session.userId, companyId } },
      });
      if (!membership || membership.role === "VIEWER") return forbidden("You do not have permission to create jobs for this company.");
    }

    const { status, deadline, jobType, experienceLevel, salaryRange, ...rest } = parsed.data;
    const job = await prisma.job.create({
      data: {
        ...rest,
        title: cleanText(rest.title),
        description: cleanText(rest.description),
        location: rest.location ? cleanText(rest.location) : undefined,
        jobType: jobType ? cleanText(jobType) : undefined,
        experienceLevel: experienceLevel ? cleanText(experienceLevel) : undefined,
        salaryRange: salaryRange ? cleanText(salaryRange) : undefined,
        deadline: deadline ? new Date(deadline) : undefined,
        skills: cleanTextList(rest.skills),
        status,
        companyId,
        createdById: session.userId,
        ...(status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
      },
      include: {
        company: { select: { id: true, name: true, slug: true } },
        _count: { select: { applications: true } },
      },
    });

    return created({ job });
  } catch (err) {
    console.error("[jobs POST]", err);
    return serverError();
  }
}

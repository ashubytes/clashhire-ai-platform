/**
 * GET    /api/jobs/[id]  — get a single job
 * PATCH  /api/jobs/[id]  — update job (recruiter who owns it, or ADMIN)
 * DELETE /api/jobs/[id]  — delete job (ADMIN or company OWNER)
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { jobSchema } from "@/lib/validation";
import {
  badRequest, forbidden, noContent, notFound, ok, serverError, unauthorized,
} from "@/lib/api-response";

type Params = { params: Promise<{ id: string }> };

async function canManageJob(userId: string, role: string, companyId: string) {
  if (role === "ADMIN") return true;
  const m = await prisma.companyMembership.findUnique({
    where: { userId_companyId: { userId, companyId } },
  });
  return !!m && (m.role === "OWNER" || m.role === "RECRUITER");
}

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, slug: true, website: true } },
        _count: { select: { applications: true } },
      },
    });
    if (!job) return notFound("Job not found.");
    return ok({ job });
  } catch (err) {
    console.error("[job GET]", err);
    return serverError();
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role === "STUDENT") return forbidden();

    const { id } = await params;
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) return notFound("Job not found.");

    if (!(await canManageJob(session.userId, session.role, job.companyId))) {
      return forbidden("You do not have permission to edit this job.");
    }

    const body = await req.json();
    const parsed = jobSchema.partial().safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { status, deadline, jobType, experienceLevel, salaryRange, title, description, location, skills } = parsed.data;
    const updated = await prisma.job.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title: title.trim() } : {}),
        ...(description !== undefined ? { description: description.trim() } : {}),
        ...(location !== undefined ? { location: location.trim() || null } : {}),
        ...(jobType !== undefined ? { jobType } : {}),
        ...(experienceLevel !== undefined ? { experienceLevel: experienceLevel.trim() || null } : {}),
        ...(salaryRange !== undefined ? { salaryRange: salaryRange.trim() || null } : {}),
        ...(deadline !== undefined ? { deadline: deadline ? new Date(deadline) : null } : {}),
        ...(skills !== undefined ? { skills } : {}),
        ...(status ? { status } : {}),
        ...(status === "PUBLISHED" && job.status !== "PUBLISHED"
          ? { publishedAt: new Date() }
          : {}),
      },
      include: {
        company: { select: { id: true, name: true, slug: true } },
        _count: { select: { applications: true } },
      },
    });

    return ok({ job: updated });
  } catch (err) {
    console.error("[job PATCH]", err);
    return serverError();
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role === "STUDENT") return forbidden();

    const { id } = await params;
    const job = await prisma.job.findUnique({ where: { id } });
    if (!job) return notFound("Job not found.");

    if (!(await canManageJob(session.userId, session.role, job.companyId))) {
      return forbidden("You do not have permission to delete this job.");
    }

    await prisma.job.delete({ where: { id } });
    return noContent();
  } catch (err) {
    console.error("[job DELETE]", err);
    return serverError();
  }
}

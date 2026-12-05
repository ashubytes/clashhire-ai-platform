/**
 * PATCH /api/applications/[id] — update application status (recruiter)
 * GET   /api/applications/[id] — get a single application
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { applicationStatusSchema } from "@/lib/validation";
import { sendEmail, escapeHtml } from "@/lib/email";
import {
  badRequest, forbidden, notFound, ok, serverError, unauthorized,
} from "@/lib/api-response";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const { id } = await params;
    const application = await prisma.application.findUnique({
      where: { id },
      include: {
        job: { include: { company: { select: { id: true, name: true } } } },
        candidate: { select: { id: true, name: true, email: true } },
      },
    });

    if (!application) return notFound("Application not found.");

    // Students can only view their own applications
    if (session.role === "STUDENT" && application.candidateId !== session.userId) {
      return forbidden();
    }
    if (session.role !== "STUDENT" && session.role !== "ADMIN") {
      const membership = await prisma.companyMembership.findUnique({ where: { userId_companyId: { userId: session.userId, companyId: application.job.companyId } } });
      if (!membership) return forbidden("You do not have permission to view this application.");
    }

    return ok({ application });
  } catch (err) {
    console.error("[application GET]", err);
    return serverError();
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role === "STUDENT") return forbidden("Only recruiters can update application status.");

    const { id } = await params;
    const application = await prisma.application.findUnique({
      where: { id },
      include: { job: true },
    });
    if (!application) return notFound("Application not found.");

    // Recruiter must belong to this company
    if (session.role !== "ADMIN") {
      const membership = await prisma.companyMembership.findUnique({
        where: {
          userId_companyId: {
            userId: session.userId,
            companyId: application.job.companyId,
          },
        },
      });
      if (!membership || membership.role === "VIEWER") return forbidden("You do not have permission to manage this application.");
    }

    const body = await req.json();
    const parsed = applicationStatusSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const updated = await prisma.application.update({
      where: { id },
      data: parsed.data,
    });

    if (updated.status !== application.status) {
      const candidate = await prisma.user.findUnique({ where: { id: application.candidateId }, select: { email: true } });
      if (candidate) void sendEmail(candidate.email, "Application status updated", `<p>Your application for <b>${escapeHtml(application.job.title)}</b> is now ${escapeHtml(updated.status.toLowerCase())}.</p>`).catch((error) => console.error("[application status email]", error));
    }

    return ok({ application: updated });
  } catch (err) {
    console.error("[application PATCH]", err);
    return serverError();
  }
}

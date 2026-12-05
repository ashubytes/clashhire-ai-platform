/**
 * GET  /api/applications          — list applications for current user (student) or company recruiter
 * POST /api/applications          — student applies to a job
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { applicationSchema } from "@/lib/validation";
import { cleanText } from "@/lib/sanitize";
import { sendEmail, escapeHtml } from "@/lib/email";
import {
  badRequest, conflict, created, forbidden, notFound, ok, serverError, unauthorized,
} from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get("jobId");
    const companyId = searchParams.get("companyId");

    if (session.role === "STUDENT") {
      // Students see their own applications
      const applications = await prisma.application.findMany({
        where: { candidateId: session.userId },
        include: {
          job: {
            include: { company: { select: { id: true, name: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
      });
      return ok({ applications });
    }

    // Recruiters/Admins see applications for their jobs
    if (!companyId && !jobId) {
      return badRequest("Provide companyId or jobId to filter applications.");
    }

    if (session.role !== "ADMIN") {
      const companyIds = await prisma.companyMembership.findMany({ where: { userId: session.userId }, select: { companyId: true } });
      const allowed = companyIds.map((membership: { companyId: string }) => membership.companyId);
      if (companyId && !allowed.includes(companyId)) return forbidden("You are not a member of this company.");
      if (jobId) {
        const job = await prisma.job.findUnique({ where: { id: jobId }, select: { companyId: true } });
        if (!job || !allowed.includes(job.companyId)) return forbidden("You do not have access to this job's applications.");
      }
      if (!jobId && !companyId) return badRequest("Provide companyId or jobId to filter applications.");
    }

    const applications = await prisma.application.findMany({
      where: {
        ...(jobId ? { jobId } : {}),
        ...(companyId ? { job: { companyId } } : {}),
      },
      include: {
        job: { select: { id: true, title: true, companyId: true, skills: true } },
        candidate: {
          select: {
            id: true,
            name: true,
            email: true,
            skills: true,
            resumeAnalyses: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: { atsScore: true, matchedSkills: true, createdAt: true },
            },
            matchResults: {
              orderBy: { createdAt: "desc" },
              take: 5,
              select: { score: true, isWinner: true, testsPassed: true, testsTotal: true },
            },
            interviewSessions: {
              where: { status: "COMPLETED" },
              orderBy: { createdAt: "desc" },
              take: 3,
              select: { type: true, level: true, score: true },
            },
            quizSubmissions: {
              orderBy: { submittedAt: "desc" },
              take: 3,
              select: { score: true, totalMarks: true, percentage: true, quiz: { select: { title: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const enriched = applications.map((app) => {
      const jobSkills = app.job.skills.map((s) => s.toLowerCase());
      const candidateSkills = Array.from(
        new Set([
          ...(app.candidate.skills ?? []),
          ...(app.candidate.resumeAnalyses[0]?.matchedSkills ?? []),
        ])
      );
      const matchedSkills = candidateSkills.filter((s) =>
        jobSkills.some((js) => js.includes(s.toLowerCase()) || s.toLowerCase().includes(js))
      );
      const skillMatchPercent =
        jobSkills.length > 0 ? Math.round((matchedSkills.length / jobSkills.length) * 100) : null;

      return {
        ...app,
        skillMatchPercent,
        matchedSkills,
        candidateSkills,
      };
    });

    return ok({ applications: enriched });
  } catch (err) {
    console.error("[applications GET]", err);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role !== "STUDENT") return forbidden("Only students can apply to jobs.");

    const body = await req.json();
    const parsed = applicationSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { jobId, coverNote } = parsed.data;

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job || job.status !== "PUBLISHED") {
      return notFound("Job not found or not accepting applications.");
    }

    const existing = await prisma.application.findUnique({
      where: { jobId_candidateId: { jobId, candidateId: session.userId } },
    });
    if (existing) {
      return conflict("You have already applied to this job.");
    }

    const application = await prisma.application.create({
      data: { jobId, candidateId: session.userId, coverNote: coverNote ? cleanText(coverNote) : undefined },
      include: { candidate: { select: { email: true, name: true } }, job: { include: { company: { select: { name: true } }, createdBy: { select: { email: true } } } } },
    });

    const title = escapeHtml(application.job.title);
    const company = escapeHtml(application.job.company.name);
    const candidateName = escapeHtml(application.candidate.name);
    const notifications = [sendEmail(application.candidate.email, "Application received", `<p>Your application for <b>${title}</b> at ${company} was received.</p>`)];
    if (application.job.createdBy?.email) notifications.push(sendEmail(application.job.createdBy.email, "New job application", `<p>${candidateName} applied for <b>${title}</b>.</p>`));
    void Promise.allSettled(notifications).then((results) => results.filter((result) => result.status === "rejected").forEach((result) => console.error("[application email]", result.reason)));

    return created({ application });
  } catch (err) {
    console.error("[applications POST]", err);
    return serverError();
  }
}

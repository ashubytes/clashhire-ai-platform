import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { quizSchema } from "@/lib/validation";
import { cleanText } from "@/lib/sanitize";
import {
  badRequest, created, forbidden, ok, serverError, unauthorized,
} from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    const companyId = req.nextUrl.searchParams.get("companyId");
    const isRecruiter = Boolean(session && session.role !== "STUDENT" && companyId);

    if (isRecruiter && session!.role !== "ADMIN") {
      const membership = await prisma.companyMembership.findUnique({
        where: { userId_companyId: { userId: session!.userId, companyId: companyId! } },
      });
      if (!membership) return forbidden("You do not belong to this company.");
    }

    if (isRecruiter && companyId) {
      const quizzes = await prisma.quiz.findMany({
        where: { companyId },
        include: {
          company: { select: { id: true, name: true, slug: true } },
          questions: { orderBy: { position: "asc" } },
          _count: { select: { submissions: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return ok({ quizzes });
    }

    // Student / public view: ONLY published quizzes, NEVER expose correctOptionIndex or explanation
    const quizzes = await prisma.quiz.findMany({
      where: { status: "PUBLISHED" },
      include: {
        company: { select: { id: true, name: true, slug: true } },
        questions: {
          orderBy: { position: "asc" },
          select: {
            id: true,
            position: true,
            prompt: true,
            options: true,
            marks: true,
          },
        },
        ...(session
          ? {
              submissions: {
                where: { candidateId: session.userId },
                select: { id: true, score: true, totalMarks: true, percentage: true, submittedAt: true },
              },
            }
          : {}),
        _count: { select: { questions: true, submissions: true } },
      },
      orderBy: { publishedAt: "desc" },
      take: 50,
    });

    return ok({ quizzes });
  } catch (err) {
    console.error("[quizzes GET]", err);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role === "STUDENT") return forbidden("Only recruiters can create quizzes.");

    const body = await req.json();
    const companyIdResult = z.string().cuid().safeParse(body.companyId);
    if (!companyIdResult.success) return badRequest("A valid companyId is required.");
    const companyId = companyIdResult.data;

    const parsed = quizSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    if (session.role !== "ADMIN") {
      const membership = await prisma.companyMembership.findUnique({
        where: { userId_companyId: { userId: session.userId, companyId } },
      });
      if (!membership || membership.role === "VIEWER") {
        return forbidden("You do not have permission to create quizzes for this company.");
      }
    }

    const data = parsed.data;
    const totalMarks = data.questions.reduce((sum, q) => sum + q.marks, 0);

    const quiz = await prisma.$transaction(async (tx) => {
      return tx.quiz.create({
        data: {
          companyId,
          createdById: session.userId,
          title: cleanText(data.title),
          description: cleanText(data.description),
          instructions: data.instructions ? cleanText(data.instructions) : null,
          durationMinutes: data.durationMinutes,
          status: data.status,
          totalMarks,
          ...(data.status === "PUBLISHED" ? { publishedAt: new Date() } : {}),
          questions: {
            create: data.questions.map((q, idx) => ({
              position: idx,
              prompt: cleanText(q.prompt),
              options: q.options.map(cleanText),
              correctOptionIndex: q.correctOptionIndex,
              marks: q.marks,
              explanation: q.explanation ? cleanText(q.explanation) : null,
            })),
          },
        },
        include: {
          company: { select: { id: true, name: true, slug: true } },
          questions: { orderBy: { position: "asc" } },
          _count: { select: { submissions: true } },
        },
      });
    });

    return created({ quiz });
  } catch (err) {
    console.error("[quizzes POST]", err);
    return serverError();
  }
}

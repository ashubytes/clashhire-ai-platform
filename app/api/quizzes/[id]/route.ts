import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { quizSchema } from "@/lib/validation";
import { cleanText } from "@/lib/sanitize";
import {
  badRequest, forbidden, noContent, notFound, ok, serverError, unauthorized,
} from "@/lib/api-response";

type Params = { params: Promise<{ id: string }> };

async function canManageCompany(userId: string, role: string, companyId: string) {
  if (role === "ADMIN") return true;
  const m = await prisma.companyMembership.findUnique({
    where: { userId_companyId: { userId, companyId } },
  });
  return Boolean(m && (m.role === "OWNER" || m.role === "RECRUITER"));
}

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    const { id } = await params;

    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: {
        company: { select: { id: true, name: true, slug: true } },
        questions: { orderBy: { position: "asc" } },
        submissions: {
          include: { candidate: { select: { id: true, name: true, email: true } } },
          orderBy: { submittedAt: "desc" },
        },
      },
    });

    if (!quiz) return notFound("Quiz not found.");

    const isManager = session
      ? await canManageCompany(session.userId, session.role, quiz.companyId)
      : false;

    if (isManager) {
      return ok({ quiz });
    }

    if (quiz.status !== "PUBLISHED") {
      return forbidden("This quiz is not currently available.");
    }

    const mySubmission = session
      ? quiz.submissions.find((s) => s.candidateId === session.userId) ?? null
      : null;

    // Never expose answer keys before submission
    const safeQuestions = quiz.questions.map((q) => ({
      id: q.id,
      position: q.position,
      prompt: q.prompt,
      options: q.options,
      marks: q.marks,
      ...(mySubmission
        ? { correctOptionIndex: q.correctOptionIndex, explanation: q.explanation }
        : {}),
    }));

    return ok({
      quiz: {
        id: quiz.id,
        title: quiz.title,
        description: quiz.description,
        instructions: quiz.instructions,
        durationMinutes: quiz.durationMinutes,
        status: quiz.status,
        totalMarks: quiz.totalMarks,
        company: quiz.company,
        questions: safeQuestions,
        mySubmission,
      },
    });
  } catch (err) {
    console.error("[quiz GET]", err);
    return serverError();
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role === "STUDENT") return forbidden();

    const { id } = await params;
    const quiz = await prisma.quiz.findUnique({ where: { id } });
    if (!quiz) return notFound("Quiz not found.");

    if (!(await canManageCompany(session.userId, session.role, quiz.companyId))) {
      return forbidden("You do not have permission to edit this quiz.");
    }

    const body = await req.json();
    const parsed = quizSchema.partial().safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const data = parsed.data;
    const updated = await prisma.$transaction(async (tx) => {
      if (data.questions) {
        await tx.quizQuestion.deleteMany({ where: { quizId: id } });
        await tx.quizQuestion.createMany({
          data: data.questions.map((q, idx) => ({
            quizId: id,
            position: idx,
            prompt: cleanText(q.prompt),
            options: q.options.map(cleanText),
            correctOptionIndex: q.correctOptionIndex,
            marks: q.marks,
            explanation: q.explanation ? cleanText(q.explanation) : null,
          })),
        });
      }

      const totalMarks = data.questions
        ? data.questions.reduce((sum, q) => sum + q.marks, 0)
        : undefined;

      return tx.quiz.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: cleanText(data.title) } : {}),
          ...(data.description !== undefined ? { description: cleanText(data.description) } : {}),
          ...(data.instructions !== undefined
            ? { instructions: data.instructions ? cleanText(data.instructions) : null }
            : {}),
          ...(data.durationMinutes !== undefined ? { durationMinutes: data.durationMinutes } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(totalMarks !== undefined ? { totalMarks } : {}),
          ...(data.status === "PUBLISHED" && quiz.status !== "PUBLISHED"
            ? { publishedAt: new Date() }
            : {}),
        },
        include: {
          company: { select: { id: true, name: true, slug: true } },
          questions: { orderBy: { position: "asc" } },
          _count: { select: { submissions: true } },
        },
      });
    });

    return ok({ quiz: updated });
  } catch (err) {
    console.error("[quiz PATCH]", err);
    return serverError();
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role === "STUDENT") return forbidden();

    const { id } = await params;
    const quiz = await prisma.quiz.findUnique({ where: { id } });
    if (!quiz) return notFound("Quiz not found.");

    if (!(await canManageCompany(session.userId, session.role, quiz.companyId))) {
      return forbidden("You do not have permission to delete this quiz.");
    }

    await prisma.quiz.delete({ where: { id } });
    return noContent();
  } catch (err) {
    console.error("[quiz DELETE]", err);
    return serverError();
  }
}

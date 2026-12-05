import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { quizSubmissionSchema } from "@/lib/validation";
import {
  badRequest, conflict, created, forbidden, notFound, serverError, unauthorized,
} from "@/lib/api-response";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role !== "STUDENT") {
      return forbidden("Only students can submit quiz attempts.");
    }

    const { id } = await params;
    const quiz = await prisma.quiz.findUnique({
      where: { id },
      include: { questions: { orderBy: { position: "asc" } } },
    });

    if (!quiz || quiz.status !== "PUBLISHED") {
      return notFound("Quiz not found or not currently open.");
    }

    const existing = await prisma.quizSubmission.findUnique({
      where: { quizId_candidateId: { quizId: id, candidateId: session.userId } },
    });
    if (existing) {
      return conflict("You have already submitted this quiz.");
    }

    const body = await req.json();
    const parsed = quizSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Invalid quiz submission.", parsed.error.flatten().fieldErrors);
    }

    const answers = parsed.data.answers;
    if (answers.length !== quiz.questions.length) {
      return badRequest(
        `Expected ${quiz.questions.length} answers, received ${answers.length}.`
      );
    }

    let score = 0;
    let totalMarks = 0;
    const breakdown = quiz.questions.map((q, idx) => {
      totalMarks += q.marks;
      const chosen = answers[idx];
      const correct = chosen === q.correctOptionIndex;
      if (correct) score += q.marks;
      return {
        questionId: q.id,
        chosenOptionIndex: chosen,
        correctOptionIndex: q.correctOptionIndex,
        isCorrect: correct,
        marksEarned: correct ? q.marks : 0,
        marksPossible: q.marks,
        explanation: q.explanation,
      };
    });

    const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

    const submission = await prisma.quizSubmission.create({
      data: {
        quizId: id,
        candidateId: session.userId,
        answers,
        score,
        totalMarks,
        percentage,
      },
    });

    return created({
      submission,
      breakdown,
    });
  } catch (err) {
    console.error("[quiz submit POST]", err);
    return serverError();
  }
}

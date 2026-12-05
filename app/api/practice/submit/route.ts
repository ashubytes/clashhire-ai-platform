import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { evaluateCodeSubmission } from "@/lib/code-evaluator";
import { CODING_PROBLEMS } from "@/lib/coding-problems";
import { badRequest, created, ok, serverError, unauthorized } from "@/lib/api-response";

const practiceSubmitSchema = z.object({
  problemSlug: z.string().min(1).max(100),
  language: z.enum(["cpp", "java", "c", "javascript", "python"]),
  code: z.string().min(1).max(50000),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const problemSlug = req.nextUrl.searchParams.get("problemSlug");
    const submissions = await prisma.practiceSubmission.findMany({
      where: {
        userId: session.userId,
        ...(problemSlug ? { problemSlug } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return ok({ submissions });
  } catch (err) {
    console.error("[practice submit GET]", err);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const body = await req.json();
    const parsed = practiceSubmitSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Invalid submission.", parsed.error.flatten().fieldErrors);
    }

    const { problemSlug, language, code } = parsed.data;
    if (!CODING_PROBLEMS.some((p) => p.slug === problemSlug)) {
      return badRequest("Unknown coding problem.");
    }

    const evaluation = await evaluateCodeSubmission({ problemSlug, language, code });

    const submission = await prisma.practiceSubmission.create({
      data: {
        userId: session.userId,
        problemSlug,
        language,
        code,
        status: evaluation.status,
        testsPassed: evaluation.testsPassed,
        testsTotal: evaluation.testsTotal,
        score: evaluation.score,
        runtimeMs: evaluation.runtimeMs,
        analysis: evaluation.analysis ?? undefined,
      },
    });

    return created({
      submission,
      evaluation,
    });
  } catch (err) {
    console.error("[practice submit POST]", err);
    return serverError("Failed to evaluate submission.");
  }
}

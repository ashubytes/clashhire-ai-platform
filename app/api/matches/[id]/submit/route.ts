/**
 * POST /api/matches/[id]/submit — server-validated code submission & winner determination.
 */
import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { publishRoomEvent } from "@/lib/socket";
import { evaluateCodeSubmission } from "@/lib/code-evaluator";
import {
  badRequest, created, forbidden, notFound, serverError, unauthorized,
} from "@/lib/api-response";

const submitSchema = z.object({
  code: z.string().min(1).max(50000),
  language: z.enum(["cpp", "java", "c", "javascript", "python"]),
});

type Params = { params: Promise<{ id: string }> };

function pickMultiplayerWinners<
  T extends { id: string; userId: string | null; testsPassed: number; score: number; submittedAt: Date | null }
>(results: T[]): string | null {
  const valid = results.filter((r) => r.userId !== null && r.testsPassed > 0 && r.score > 0);
  if (valid.length === 0) return null;

  valid.sort((a, b) => {
    if (b.testsPassed !== a.testsPassed) return b.testsPassed - a.testsPassed;
    if (b.score !== a.score) return b.score - a.score;
    const ta = a.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const tb = b.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    return ta - tb;
  });

  // Check for exact tie between top two players
  if (
    valid.length >= 2 &&
    valid[0].testsPassed === valid[1].testsPassed &&
    valid[0].score === valid[1].score &&
    (valid[0].submittedAt?.getTime() ?? 0) === (valid[1].submittedAt?.getTime() ?? 0)
  ) {
    return null; // Draw
  }

  return valid[0].id;
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const { id: matchId } = await params;
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: { room: true },
    });

    if (!match) return notFound("Match not found.");
    if (match.status !== "IN_PROGRESS") {
      return forbidden("This match has already ended.");
    }

    // Server-authoritative clock check
    const endsAtMs = match.startedAt.getTime() + match.room.durationMinutes * 60 * 1000;
    if (Date.now() > endsAtMs) {
      await prisma.$transaction([
        prisma.match.update({ where: { id: matchId }, data: { status: "FINISHED", endedAt: new Date() } }),
        prisma.codingRoom.update({ where: { id: match.roomId }, data: { status: "FINISHED" } }),
      ]);
      publishRoomEvent(match.roomId, "room:sync", { refresh: true });
      return forbidden("Match time has expired.");
    }

    // Verify user is a participant
    const participant = await prisma.roomParticipant.findUnique({
      where: { roomId_userId: { roomId: match.roomId, userId: session.userId } },
    });
    if (!participant) return forbidden("You are not a participant in this match.");

    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { code, language } = parsed.data;
    const submittedAt = new Date();

    const evaluation = await evaluateCodeSubmission({
      problemSlug: match.problemSlug,
      language,
      code,
    });

    if (!evaluation.executionConfigured) {
      return badRequest(
        "Code execution engine (Judge0) is not configured on the server. Set JUDGE0_BASE_URL in .env to evaluate Coding Clash submissions."
      );
    }

    const finalScore = evaluation.testsPassed === 0 ? 0 : Math.min(100, Math.max(0, evaluation.score));
    const feedbackText =
      evaluation.compileOutput ||
      evaluation.stderr ||
      evaluation.analysis?.logicalCorrectness ||
      evaluation.status;

    const result = await prisma.matchResult.upsert({
      where: { matchId_userId: { matchId, userId: session.userId } },
      create: {
        matchId,
        userId: session.userId,
        testsPassed: evaluation.testsPassed,
        testsTotal: evaluation.testsTotal,
        score: finalScore,
        runtimeMs: evaluation.runtimeMs,
        status: evaluation.status,
        feedback: feedbackText,
        code,
        language,
        analysis: evaluation.analysis ?? undefined,
        submittedAt,
      },
      update: {
        testsPassed: evaluation.testsPassed,
        testsTotal: evaluation.testsTotal,
        score: finalScore,
        runtimeMs: evaluation.runtimeMs,
        status: evaluation.status,
        feedback: feedbackText,
        code,
        language,
        analysis: evaluation.analysis ?? undefined,
        submittedAt,
      },
    });

    if (match.mode === "STUDENT_VS_AI") {
      const botLabel = match.aiOpponentLabel || "CodeBot Rookie";
      let aiPassed = 3;
      let aiScore = 60;
      let aiRuntime = 120;

      if (botLabel.includes("Beast")) {
        aiPassed = 5;
        aiScore = 95;
        aiRuntime = 45;
      } else if (botLabel.includes("Pro")) {
        aiPassed = 4;
        aiScore = 80;
        aiRuntime = 80;
      }

      const playerWon =
        evaluation.testsPassed > 0 &&
        (evaluation.testsPassed > aiPassed ||
          (evaluation.testsPassed === aiPassed && finalScore > aiScore));

      const aiWon =
        aiPassed > evaluation.testsPassed ||
        (aiPassed === evaluation.testsPassed && aiScore > finalScore);

      const existingAi = await prisma.matchResult.findFirst({
        where: { matchId, userId: null },
        select: { id: true },
      });

      const aiData = {
        testsPassed: aiPassed,
        testsTotal: evaluation.testsTotal,
        score: aiScore,
        runtimeMs: aiRuntime,
        status: aiPassed === 5 ? "Accepted" : "Partially Correct",
        feedback: `${botLabel} completed ${aiPassed}/${evaluation.testsTotal} test cases.`,
        submittedAt: new Date(submittedAt.getTime() - 2000),
        isWinner: aiWon,
      };

      await prisma.$transaction([
        existingAi
          ? prisma.matchResult.update({ where: { id: existingAi.id }, data: aiData })
          : prisma.matchResult.create({ data: { matchId, userId: null, ...aiData } }),
        prisma.matchResult.update({
          where: { matchId_userId: { matchId, userId: session.userId } },
          data: { isWinner: playerWon },
        }),
        prisma.match.update({ where: { id: matchId }, data: { status: "FINISHED", endedAt: new Date() } }),
        prisma.codingRoom.update({ where: { id: match.roomId }, data: { status: "FINISHED" } }),
      ]);
    } else {
      // Student-to-student: finalize when all human participants have submitted
      const [participantCount, results] = await Promise.all([
        prisma.roomParticipant.count({ where: { roomId: match.roomId } }),
        prisma.matchResult.findMany({ where: { matchId } }),
      ]);

      const humanResults = results.filter((r) => r.userId !== null);
      if (participantCount >= 2 && humanResults.length >= participantCount) {
        const winnerResultId = pickMultiplayerWinners(humanResults);
        await prisma.$transaction([
          prisma.matchResult.updateMany({ where: { matchId }, data: { isWinner: false } }),
          ...(winnerResultId
            ? [prisma.matchResult.update({ where: { id: winnerResultId }, data: { isWinner: true } })]
            : []),
          prisma.match.update({ where: { id: matchId }, data: { status: "FINISHED", endedAt: new Date() } }),
          prisma.codingRoom.update({ where: { id: match.roomId }, data: { status: "FINISHED" } }),
          prisma.matchmakingQueue.deleteMany({ where: { matchedRoomId: match.roomId } }),
        ]);
      }
    }

    publishRoomEvent(match.roomId, "match:result", { matchId, userId: session.userId, score: finalScore });
    publishRoomEvent(match.roomId, "room:sync", { refresh: true });

    return created({
      result: {
        testsPassed: evaluation.testsPassed,
        testsTotal: evaluation.testsTotal,
        score: finalScore,
        runtimeMs: evaluation.runtimeMs,
        submittedAt: result.submittedAt,
        status: evaluation.status,
        feedback: feedbackText,
        analysis: evaluation.analysis,
      },
      notice: `${evaluation.status} · ${evaluation.testsPassed}/${evaluation.testsTotal} tests passed`,
      status: evaluation.status,
      feedback: feedbackText,
    });
  } catch (err) {
    console.error("[match submit]", err);
    return serverError();
  }
}

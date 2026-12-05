/**
 * POST /api/rooms        — create a new Coding Clash room
 * GET  /api/rooms        — list rooms for the current user
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { CODING_PROBLEMS } from "@/lib/coding-problems";
import { createRoomSchema } from "@/lib/validation";
import {
  badRequest, created, ok, serverError, unauthorized,
} from "@/lib/api-response";

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars
  let code = "CH-";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const body = await req.json();
    const parsed = createRoomSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { language, difficulty, durationMinutes, mode, aiLevel, problemSlug } = parsed.data;
    const selectedProblem = problemSlug ? CODING_PROBLEMS.find((problem) => problem.slug === problemSlug) : undefined;
    if (problemSlug && !selectedProblem) return badRequest("Choose a valid coding question.");
    if (selectedProblem && selectedProblem.difficulty.toLowerCase() !== difficulty) return badRequest("The selected question does not match this difficulty.");
    const challengeSlug = selectedProblem?.slug ?? getRandomProblem(difficulty);

    // Generate unique room code (retry up to 5 times on collision)
    let code = "";
    for (let i = 0; i < 5; i++) {
      const candidate = generateRoomCode();
      const existing = await prisma.codingRoom.findUnique({ where: { code: candidate } });
      if (!existing) { code = candidate; break; }
    }
    if (!code) return serverError("Failed to generate unique room code. Please retry.");

    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000 + 30 * 60 * 1000);

    const room = await prisma.codingRoom.create({
      data: {
        code,
        hostId: session.userId,
        language,
        difficulty,
        challengeSlug,
        durationMinutes,
        status: mode === "STUDENT_VS_AI" ? "IN_PROGRESS" : "WAITING",
        expiresAt,
      },
    });

    // Add host as first participant
    await prisma.roomParticipant.create({
      data: { roomId: room.id, userId: session.userId, isReady: mode === "STUDENT_VS_AI" },
    });

    // For AI mode, create the match immediately
    if (mode === "STUDENT_VS_AI") {
      const aiLabels: Record<string, string> = {
        ROOKIE: "CodeBot Rookie",
        PRO: "CodeBot Pro",
        BEAST: "CodeBot Beast",
      };

      await prisma.match.create({
        data: {
          roomId: room.id,
          mode: "STUDENT_VS_AI",
          status: "IN_PROGRESS",
          problemSlug: challengeSlug,
          aiOpponentLabel: aiLabels[aiLevel ?? "ROOKIE"] ?? "CodeBot",
        },
      });
    }

    return created({
      room: {
        id: room.id,
        code: room.code,
        language: room.language,
        difficulty: room.difficulty,
        durationMinutes: room.durationMinutes,
        mode,
        expiresAt: room.expiresAt,
      },
    });
  } catch (err) {
    console.error("[rooms POST]", err);
    return serverError();
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const rooms = await prisma.codingRoom.findMany({
      where: {
        OR: [
          { hostId: session.userId },
          { participants: { some: { userId: session.userId } } },
        ],
      },
      include: {
        participants: {
          include: { user: { select: { id: true, name: true } } },
        },
        matches: {
          orderBy: { startedAt: "desc" },
          take: 1,
          include: {
            results: {
              where: { userId: session.userId },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    return ok({ rooms });
  } catch (err) {
    console.error("[rooms GET]", err);
    return serverError();
  }
}

function getRandomProblem(difficulty: string): string {
  const list = CODING_PROBLEMS.filter((problem) => problem.difficulty.toLowerCase() === difficulty);
  const candidates = list.length ? list : CODING_PROBLEMS;
  return candidates[Math.floor(Math.random() * candidates.length)].slug;
}

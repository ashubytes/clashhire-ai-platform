import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { CODING_PROBLEMS } from "@/lib/coding-problems";
import { badRequest, forbidden, ok, serverError, unauthorized } from "@/lib/api-response";

const queueSchema = z.object({
  mode: z.enum(["STUDENT_VS_STUDENT", "STUDENT_VS_AI"]).default("STUDENT_VS_STUDENT"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("easy"),
  language: z.enum(["cpp", "java", "c", "javascript", "python"]).default("cpp"),
  aiLevel: z.enum(["ROOKIE", "PRO", "BEAST"]).optional().default("ROOKIE"),
  problemSlug: z.string().max(80).optional(),
});

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "CH-";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function pickProblem(difficulty: string, requestedSlug?: string): string {
  if (requestedSlug && CODING_PROBLEMS.some((p) => p.slug === requestedSlug)) {
    return requestedSlug;
  }
  const list = CODING_PROBLEMS.filter((p) => p.difficulty.toLowerCase() === difficulty);
  const candidates = list.length ? list : CODING_PROBLEMS;
  return candidates[Math.floor(Math.random() * candidates.length)].slug;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const entry = await prisma.matchmakingQueue.findUnique({
      where: { userId: session.userId },
    });

    if (!entry) {
      return ok({ status: "IDLE", matchedRoomId: null });
    }

    return ok({
      status: entry.status,
      matchedRoomId: entry.matchedRoomId,
      difficulty: entry.difficulty,
      language: entry.language,
    });
  } catch (err) {
    console.error("[matchmaking GET]", err);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const body = await req.json();
    const parsed = queueSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Invalid matchmaking request.", parsed.error.flatten().fieldErrors);
    }

    const { mode, difficulty, language, aiLevel, problemSlug } = parsed.data;
    const durationMinutes = 15;
    const challengeSlug = pickProblem(difficulty, problemSlug);

    if (mode === "STUDENT_VS_AI") {
      const aiLabels: Record<string, string> = {
        ROOKIE: "CodeBot Rookie",
        PRO: "CodeBot Pro",
        BEAST: "CodeBot Beast",
      };
      const code = generateRoomCode();
      const expiresAt = new Date(Date.now() + (durationMinutes + 30) * 60 * 1000);

      const room = await prisma.$transaction(async (tx) => {
        const createdRoom = await tx.codingRoom.create({
          data: {
            code,
            hostId: session.userId,
            language,
            difficulty,
            challengeSlug,
            durationMinutes,
            status: "IN_PROGRESS",
            expiresAt,
          },
        });
        await tx.roomParticipant.create({
          data: { roomId: createdRoom.id, userId: session.userId, isReady: true },
        });
        await tx.match.create({
          data: {
            roomId: createdRoom.id,
            mode: "STUDENT_VS_AI",
            status: "IN_PROGRESS",
            problemSlug: challengeSlug,
            aiOpponentLabel: aiLabels[aiLevel] ?? "CodeBot Rookie",
          },
        });
        return createdRoom;
      });

      return ok({ matched: true, status: "MATCHED", roomId: room.id, code: room.code });
    }

    // STUDENT_VS_STUDENT matchmaking queue
    if (session.role !== "STUDENT" && session.role !== "ADMIN") {
      return forbidden("Only students can enter student-to-student matchmaking.");
    }

    // Prevent joining queue if user already has an active in-progress match
    const activeParticipation = await prisma.roomParticipant.findFirst({
      where: {
        userId: session.userId,
        room: {
          status: "IN_PROGRESS",
          expiresAt: { gt: new Date() },
        },
      },
      select: { roomId: true },
    });
    if (activeParticipation) {
      return ok({
        matched: true,
        status: "MATCHED",
        roomId: activeParticipation.roomId,
        alreadyInMatch: true,
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Remove stale queue entries older than 10 minutes
      const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
      await tx.matchmakingQueue.deleteMany({
        where: { status: "WAITING", updatedAt: { lt: tenMinsAgo } },
      });

      // Look for another waiting student with same difficulty & language
      const opponent = await tx.matchmakingQueue.findFirst({
        where: {
          userId: { not: session.userId },
          status: "WAITING",
          difficulty,
          language,
        },
        orderBy: { createdAt: "asc" },
      });

      if (opponent) {
        const claimed = await tx.matchmakingQueue.updateMany({
          where: { id: opponent.id, status: "WAITING" },
          data: { status: "MATCHED" },
        });

        if (claimed.count === 1) {
          const code = generateRoomCode();
          const expiresAt = new Date(Date.now() + (durationMinutes + 30) * 60 * 1000);

          const room = await tx.codingRoom.create({
            data: {
              code,
              hostId: opponent.userId,
              language,
              difficulty,
              challengeSlug,
              durationMinutes,
              status: "IN_PROGRESS",
              expiresAt,
            },
          });

          await tx.roomParticipant.createMany({
            data: [
              { roomId: room.id, userId: opponent.userId, isReady: true },
              { roomId: room.id, userId: session.userId, isReady: true },
            ],
          });

          await tx.match.create({
            data: {
              roomId: room.id,
              mode: "FRIEND_VS_FRIEND",
              status: "IN_PROGRESS",
              problemSlug: challengeSlug,
            },
          });

          await tx.matchmakingQueue.update({
            where: { id: opponent.id },
            data: { status: "MATCHED", matchedRoomId: room.id },
          });

          await tx.matchmakingQueue.upsert({
            where: { userId: session.userId },
            create: {
              userId: session.userId,
              difficulty,
              language,
              status: "MATCHED",
              matchedRoomId: room.id,
            },
            update: {
              difficulty,
              language,
              status: "MATCHED",
              matchedRoomId: room.id,
            },
          });

          return { matched: true as const, roomId: room.id, code: room.code };
        }
      }

      // No opponent available — place user in honest WAITING queue
      await tx.matchmakingQueue.upsert({
        where: { userId: session.userId },
        create: {
          userId: session.userId,
          difficulty,
          language,
          status: "WAITING",
          matchedRoomId: null,
        },
        update: {
          difficulty,
          language,
          status: "WAITING",
          matchedRoomId: null,
        },
      });

      return { matched: false as const, status: "WAITING" };
    });

    return ok(result);
  } catch (err) {
    console.error("[matchmaking POST]", err);
    return serverError("Matchmaking failed.");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    await prisma.matchmakingQueue.deleteMany({
      where: { userId: session.userId },
    });

    return ok({ status: "CANCELLED" });
  } catch (err) {
    console.error("[matchmaking DELETE]", err);
    return serverError();
  }
}

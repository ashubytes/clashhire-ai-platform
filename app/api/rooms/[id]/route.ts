/**
 * GET   /api/rooms/[id]         — get room details and participants
 * PATCH /api/rooms/[id]/ready   — toggle ready status for current user
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { publishRoomEvent } from "@/lib/socket";
import { CODING_PROBLEMS } from "@/lib/coding-problems";
import {
  forbidden, notFound, ok, serverError, unauthorized,
} from "@/lib/api-response";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const { id } = await params;
    const room = await prisma.codingRoom.findUnique({
      where: { id },
      include: {
        host: { select: { id: true, name: true } },
        participants: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { joinedAt: "asc" },
        },
        matches: {
          orderBy: { startedAt: "desc" },
          take: 1,
          include: {
            results: {
              include: { user: { select: { id: true, name: true } } },
            },
          },
        },
      },
    });

    if (!room) return notFound("Room not found.");

    // Only participants can view room details
    const isParticipant = room.participants.some((p: { userId: string }) => p.userId === session.userId);
    if (!isParticipant && session.role !== "ADMIN") {
      return forbidden("You are not a participant in this room.");
    }

    // Server-authoritative timeout finalization
    const activeMatch = room.matches?.[0];
    if (activeMatch && activeMatch.status === "IN_PROGRESS") {
      const endsAtMs = activeMatch.startedAt.getTime() + room.durationMinutes * 60 * 1000;
      if (Date.now() > endsAtMs) {
        const valid = activeMatch.results.filter((r) => r.testsPassed > 0 && r.score > 0);
        valid.sort((a, b) => {
          if (b.testsPassed !== a.testsPassed) return b.testsPassed - a.testsPassed;
          if (b.score !== a.score) return b.score - a.score;
          return (a.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.submittedAt?.getTime() ?? Number.MAX_SAFE_INTEGER);
        });
        const isTie =
          valid.length >= 2 &&
          valid[0].testsPassed === valid[1].testsPassed &&
          valid[0].score === valid[1].score;
        const winnerId = valid.length > 0 && !isTie ? valid[0].id : null;

        await prisma.$transaction([
          prisma.matchResult.updateMany({ where: { matchId: activeMatch.id }, data: { isWinner: false } }),
          ...(winnerId ? [prisma.matchResult.update({ where: { id: winnerId }, data: { isWinner: true } })] : []),
          prisma.match.update({ where: { id: activeMatch.id }, data: { status: "FINISHED", endedAt: new Date() } }),
          prisma.codingRoom.update({ where: { id: room.id }, data: { status: "FINISHED" } }),
        ]);

        const refreshed = await prisma.codingRoom.findUnique({
          where: { id },
          include: {
            host: { select: { id: true, name: true } },
            participants: { include: { user: { select: { id: true, name: true } } }, orderBy: { joinedAt: "asc" } },
            matches: { orderBy: { startedAt: "desc" }, take: 1, include: { results: { include: { user: { select: { id: true, name: true } } } } } },
          },
        });
        return ok({ room: refreshed, currentUserId: session.userId });
      }
    }

    return ok({ room, currentUserId: session.userId });
  } catch (err) {
    console.error("[room GET]", err);
    return serverError();
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const { id } = await params;
    const participant = await prisma.roomParticipant.findUnique({
      where: { roomId_userId: { roomId: id, userId: session.userId } },
    });

    if (!participant) return forbidden("You are not a participant in this room.");

    const roomState = await prisma.codingRoom.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!roomState) return notFound("Room not found.");
    if (roomState.status !== "WAITING") return forbidden("This room is no longer waiting for players.");
    const updated = await prisma.roomParticipant.update({
      where: { roomId_userId: { roomId: id, userId: session.userId } },
      data: { isReady: !participant.isReady },
    });

    // Check if all participants are ready → auto-start match
    const room = await prisma.codingRoom.findUnique({
      where: { id },
      include: { participants: true },
    });

    let matchStarted = false;
    if (room && updated.isReady) {
      const allReady = room.participants.every((p: { isReady: boolean; userId: string }) => p.isReady || p.userId === session.userId);
      if (allReady && room.participants.length >= 2) {
        const started = await prisma.$transaction(async (tx) => {
          const claimed = await tx.codingRoom.updateMany({ where: { id, status: "WAITING" }, data: { status: "IN_PROGRESS" } });
          if (!claimed.count) return false;
          await tx.match.create({ data: { roomId: id, mode: "FRIEND_VS_FRIEND", status: "IN_PROGRESS", problemSlug: room.challengeSlug ?? getRandomProblem(room.difficulty) } });
          return true;
        });
        matchStarted = started;
      }
    }

    publishRoomEvent(id, "participant:ready", { userId: session.userId, isReady: updated.isReady });
    if (matchStarted) publishRoomEvent(id, "match:start", { roomId: id });

    publishRoomEvent(id, "room:sync", { refresh: true });
    return ok({ isReady: updated.isReady, matchStarted });
  } catch (err) {
    console.error("[room PATCH]", err);
    return serverError();
  }
}

function getRandomProblem(difficulty: string): string {
  const list = CODING_PROBLEMS.filter((problem) => problem.difficulty.toLowerCase() === difficulty);
  const candidates = list.length ? list : CODING_PROBLEMS;
  return candidates[Math.floor(Math.random() * candidates.length)].slug;
}

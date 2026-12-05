/**
 * POST /api/rooms/join — join an existing room by code
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { publishRoomEvent } from "@/lib/socket";
import { joinRoomSchema } from "@/lib/validation";
import {
  badRequest, conflict, notFound, ok, serverError, unauthorized,
} from "@/lib/api-response";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const body = await req.json();
    const parsed = joinRoomSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { code } = parsed.data;

    const room = await prisma.codingRoom.findUnique({
      where: { code },
      include: {
        participants: { select: { userId: true } },
      },
    });

    if (!room) return notFound("Room not found. Check the code and try again.");
    if (room.status !== "WAITING") {
      return conflict(
        room.status === "FINISHED"
          ? "This room's match has already ended."
          : "This room is not accepting new participants right now."
      );
    }
    if (new Date() > room.expiresAt) {
      return conflict("This room has expired.");
    }

    const alreadyIn = room.participants.some((p: { userId: string }) => p.userId === session.userId);
    if (alreadyIn) {
      return ok({ room, alreadyJoined: true });
    }

    await prisma.roomParticipant.create({
      data: { roomId: room.id, userId: session.userId, isReady: false },
    });
    publishRoomEvent(room.id, "room:sync", { refresh: true });

    return ok({
      room: {
        id: room.id,
        code: room.code,
        language: room.language,
        difficulty: room.difficulty,
        durationMinutes: room.durationMinutes,
        expiresAt: room.expiresAt,
      },
      alreadyJoined: false,
    });
  } catch (err) {
    console.error("[rooms join]", err);
    return serverError();
  }
}

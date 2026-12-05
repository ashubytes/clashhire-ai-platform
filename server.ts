import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import { prisma } from "./lib/prisma";
import { SESSION_COOKIE_NAME, verifyToken } from "./lib/session-token";
import { registerSocketServer } from "./lib/socket";

const dev = process.argv.includes("--dev");
Reflect.set(process.env, "NODE_ENV", dev ? "development" : "production");
const hostname = process.env.HOST || "0.0.0.0";
const port = Number(process.env.PORT || 3000);
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

function getCookie(raw: string | undefined, name: string) {
  return raw?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
}

async function start() {
  await app.prepare();
  const server = createServer((req, res) => handle(req, res));
  const allowedOrigin = process.env.APP_ORIGIN;
  const io = new Server(server, { cors: allowedOrigin ? { origin: allowedOrigin, credentials: true } : undefined, pingInterval: 25000, pingTimeout: 20000 });
  registerSocketServer(io);

  io.use(async (socket, nextSocket) => {
    const token = getCookie(socket.request.headers.cookie, SESSION_COOKIE_NAME);
    const session = token ? await verifyToken(token) : null;
    if (!session) return nextSocket(new Error("Authentication required."));
    socket.data.userId = session.userId;
    nextSocket();
  });

  io.on("connection", (socket) => {
    socket.on("room:join", async (roomId: unknown, acknowledge?: (result: { ok: boolean; error?: string }) => void) => {
      if (typeof roomId !== "string" || roomId.length > 64) return acknowledge?.({ ok: false, error: "Invalid room." });
      try {
        const participant = await prisma.roomParticipant.findUnique({ where: { roomId_userId: { roomId, userId: socket.data.userId } } });
        if (!participant) return acknowledge?.({ ok: false, error: "You are not a room participant." });
        const roomKey = `room:${roomId}`;
        await socket.join(roomKey);
        const roomIds = (socket.data.roomIds as Set<string> | undefined) ?? new Set<string>();
        roomIds.add(roomId);
        socket.data.roomIds = roomIds;
        const room = await prisma.codingRoom.findUnique({ where: { id: roomId }, include: {
          host: { select: { id: true, name: true } },
          participants: { include: { user: { select: { id: true, name: true } } }, orderBy: { joinedAt: "asc" } },
          matches: { orderBy: { startedAt: "desc" }, take: 1, include: { results: { include: { user: { select: { id: true, name: true } } } } } },
        } });
        if (!room) { await socket.leave(roomKey); roomIds.delete(roomId); return acknowledge?.({ ok: false, error: "Room not found." }); }
        socket.emit("room:sync", room);
        acknowledge?.({ ok: true });
      } catch {
        acknowledge?.({ ok: false, error: "Could not join room." });
      }
    });
    socket.on("room:leave", (roomId: unknown) => {
      if (typeof roomId === "string") {
        void socket.leave(`room:${roomId}`);
        (socket.data.roomIds as Set<string> | undefined)?.delete(roomId);
      }
    });
    socket.on("disconnect", async () => {
      // Drop readiness only after the user's final active tab leaves this room.
      const joinedRoomIds = [...((socket.data.roomIds as Set<string> | undefined) ?? new Set<string>())];
      for (const roomId of joinedRoomIds) {
        const roomKey = `room:${roomId}`;
        try {
          const peers = await io.in(roomKey).fetchSockets();
          if (peers.some((peer) => peer.data.userId === socket.data.userId)) continue;
          const participant = await prisma.roomParticipant.updateMany({ where: { roomId, userId: socket.data.userId, isReady: true }, data: { isReady: false } });
          if (participant.count) io.to(roomKey).emit("participant:ready", { userId: socket.data.userId, isReady: false });
        } catch (error) { console.error("[socket disconnect cleanup]", error); }
      }
    });
  });

  server.listen(port, hostname, () => console.log(`> ClashHire ready at http://${hostname}:${port}`));
}

start().catch((error) => { console.error(error); process.exit(1); });

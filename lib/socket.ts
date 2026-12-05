import type { Server as SocketIOServer } from "socket.io";

declare global {
  // The custom Node server and Next route handlers run in the same process.
  var clashHireIO: SocketIOServer | undefined;
}

export function registerSocketServer(io: SocketIOServer) {
  globalThis.clashHireIO = io;
}

export function publishRoomEvent(roomId: string, event: string, payload: unknown) {
  globalThis.clashHireIO?.to(`room:${roomId}`).emit(event, payload);
}

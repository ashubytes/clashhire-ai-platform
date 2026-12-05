import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { badRequest, forbidden, ok, serverError, unauthorized } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role !== "ADMIN") return forbidden("Admin access required.");
    const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, name: true, email: true, role: true, createdAt: true } });
    return ok({ users });
  } catch (error) { console.error("[admin users GET]", error); return serverError(); }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role !== "ADMIN") return forbidden("Admin access required.");
    const parsed = z.object({ userId: z.string().cuid(), role: z.enum(["STUDENT", "RECRUITER"]) }).safeParse(await req.json());
    if (!parsed.success) return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    const user = await prisma.user.update({ where: { id: parsed.data.userId }, data: { role: parsed.data.role },
      select: { id: true, name: true, email: true, role: true } });
    return ok({ user });
  } catch (error) { console.error("[admin users PATCH]", error); return serverError(); }
}

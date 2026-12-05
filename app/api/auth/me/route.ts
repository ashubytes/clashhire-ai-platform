/** Authenticated account profile endpoints. */
import { NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { badRequest, ok, unauthorized, notFound, serverError } from "@/lib/api-response";
import { profileSchema } from "@/lib/validation";
import { cleanText, cleanTextList } from "@/lib/sanitize";

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, email: true, role: true, bio: true, skills: true, avatarUrl: true, createdAt: true,
        memberships: { include: { company: { select: { id: true, name: true, slug: true } } } },
      },
    });
    if (!user) return notFound("User not found.");
    return ok({ user });
  } catch (err) {
    console.error("[me GET]", err);
    return serverError();
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    const parsed = profileSchema.safeParse(await req.json());
    if (!parsed.success) return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    const input = parsed.data;
    const user = await prisma.user.update({
      where: { id: session.userId },
      data: {
        ...(input.name !== undefined ? { name: cleanText(input.name) } : {}),
        ...(input.bio !== undefined ? { bio: cleanText(input.bio) || null } : {}),
        ...(input.skills !== undefined ? { skills: cleanTextList(input.skills) } : {}),
        ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl || null } : {}),
      },
      select: { id: true, name: true, email: true, role: true, bio: true, skills: true, avatarUrl: true, updatedAt: true },
    });
    return ok({ user });
  } catch (err) {
    console.error("[me PATCH]", err);
    return serverError();
  }
}

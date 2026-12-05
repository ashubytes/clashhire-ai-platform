/**
 * POST /api/auth/register
 * Creates a new user account (STUDENT or RECRUITER).
 */
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validation";
import { createSession } from "@/lib/session";
import { badRequest, conflict, created, serverError, tooManyRequests } from "@/lib/api-response";
import { clientAddress, rateLimit } from "@/lib/rate-limit";
import { cleanText } from "@/lib/sanitize";

export async function POST(req: NextRequest) {
  const limit = rateLimit(`register:${clientAddress(req)}`, 5, 60 * 60_000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfter);
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { password, role } = parsed.data;
    const name = cleanText(parsed.data.name);
    const email = parsed.data.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return conflict("An account with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role },
      select: { id: true, name: true, email: true, role: true },
    });

    const res = created({ user });
    await createSession({ userId: user.id, role: user.role, name: user.name, email: user.email }, res);
    return res;
  } catch (err) {
    console.error("[register]", err);
    return serverError();
  }
}

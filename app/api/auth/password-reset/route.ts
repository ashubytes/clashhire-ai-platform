import { createHash, randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { forgotPasswordSchema, resetPasswordSchema } from "@/lib/validation";
import { badRequest, ok, tooManyRequests, serverError } from "@/lib/api-response";
import { clientAddress, rateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email";

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function POST(req: NextRequest) {
  const limit = rateLimit(`password-reset:${clientAddress(req)}`, 5, 15 * 60_000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfter);
  try {
    const parsed = forgotPasswordSchema.safeParse(await req.json());
    if (!parsed.success) return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
    let developmentToken: string | undefined;
    if (user) {
      const token = randomBytes(32).toString("base64url");
      await prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: digest(token), expiresAt: new Date(Date.now() + 30 * 60_000) },
      });
      const origin = process.env.APP_ORIGIN ?? new URL(req.url).origin;
      const link = `${origin}/reset-password?token=${encodeURIComponent(token)}`;
      const sent = await sendEmail(user.email, "Reset your ClashHire password", `<p>Use this link within 30 minutes to reset your password:</p><p><a href="${link}">Reset password</a></p>`);
      if (!sent && process.env.NODE_ENV !== "production") developmentToken = token;
    }
    return ok({ message: "If an account exists for that address, a reset link will be sent.", ...(developmentToken ? { developmentToken } : {}) });
  } catch (err) {
    console.error("[password reset request]", err);
    return serverError();
  }
}

export async function PATCH(req: NextRequest) {
  const limit = rateLimit(`password-reset-complete:${clientAddress(req)}`, 10, 15 * 60_000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfter);
  try {
    const parsed = resetPasswordSchema.safeParse(await req.json());
    if (!parsed.success) return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    const reset = await prisma.passwordResetToken.findUnique({ where: { tokenHash: digest(parsed.data.token) } });
    if (!reset || reset.usedAt || reset.expiresAt <= new Date()) return badRequest("This reset link is invalid or expired.");
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const claimed = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const claim = await tx.passwordResetToken.updateMany({ where: { id: reset.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (!claim.count) return false;
      await tx.user.update({ where: { id: reset.userId }, data: { passwordHash } });
      await tx.passwordResetToken.updateMany({ where: { userId: reset.userId, id: { not: reset.id }, usedAt: null }, data: { usedAt: now } });
      return true;
    });
    if (!claimed) return badRequest("This reset link is invalid or expired.");
    return ok({ message: "Password updated. You can now sign in." });
  } catch (err) {
    console.error("[password reset complete]", err);
    return serverError();
  }
}

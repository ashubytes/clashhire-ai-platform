/**
 * GET  /api/companies        — list companies (recruiter/admin)
 * POST /api/companies        — create a company (any authenticated user, becomes OWNER)
 */
import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { createSession } from "@/lib/session";
import { cleanText } from "@/lib/sanitize";
import {
  badRequest, conflict, created, forbidden, ok, serverError, unauthorized,
} from "@/lib/api-response";

const companySchema = z.object({
  name: z.string().min(2).max(120),
  slug: z.string().min(2).max(60).regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, and hyphens only"),
  website: z.string().url().optional().or(z.literal("")),
  description: z.string().max(2000).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    if (session.role === "STUDENT") return forbidden("Students cannot list companies.");

    // Admins see all; recruiters see their own companies
    const companies = await prisma.company.findMany({
      where:
        session.role === "ADMIN"
          ? undefined
          : { memberships: { some: { userId: session.userId } } },
      include: {
        _count: { select: { jobs: true, memberships: true } },
        memberships: {
          where: { userId: session.userId },
          select: { role: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return ok({ companies });
  } catch (err) {
    console.error("[companies GET]", err);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const body = await req.json();
    const parsed = companySchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { website } = parsed.data;
    const name = cleanText(parsed.data.name);
    const slug = parsed.data.slug.trim();
    const description = parsed.data.description ? cleanText(parsed.data.description) : undefined;

    const existing = await prisma.company.findUnique({ where: { slug } });
    if (existing) return conflict("A company with this slug already exists. Choose a different name.");

    const { company, role } = await prisma.$transaction(async (tx) => {
      const newCompany = await tx.company.create({ data: { name, slug, website: website || null, description } });
      await tx.companyMembership.create({ data: { userId: session.userId, companyId: newCompany.id, role: "OWNER" } });
      const user = session.role === "STUDENT" ? await tx.user.update({ where: { id: session.userId }, data: { role: "RECRUITER" }, select: { role: true } }) : { role: session.role };
      return { company: newCompany, role: user.role };
    });

    const response = created({ company });
    await createSession({ userId: session.userId, role, name: session.name, email: session.email }, response);
    return response;
  } catch (err) {
    console.error("[companies POST]", err);
    return serverError();
  }
}

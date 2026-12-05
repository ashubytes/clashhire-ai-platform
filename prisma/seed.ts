// Seed data for ClashHire platform. Safe to run repeatedly (uses upsert).
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createHmac } from "node:crypto";

const prisma = new PrismaClient();

async function main() {
  const password = process.env.SEED_USER_PASSWORD || "Password123!";
  const passwordHash = await bcrypt.hash(password, 10);

  // Admin users
  await prisma.user.upsert({
    where: { email: "admin@example.test" },
    update: { name: "System Administrator", passwordHash },
    create: { email: "admin@example.test", name: "System Administrator", passwordHash, role: "ADMIN" },
  });
  await prisma.user.upsert({
    where: { email: "arun.admin@clashhire.internal" },
    update: { name: "System Administrator", passwordHash },
    create: { email: "arun.admin@clashhire.internal", name: "System Administrator", passwordHash, role: "ADMIN" },
  });

  // Student users (Ashu Sharma)
  const student = await prisma.user.upsert({
    where: { email: "student@example.test" },
    update: { name: "Ashu Sharma", passwordHash },
    create: { email: "student@example.test", name: "Ashu Sharma", passwordHash, role: "STUDENT" },
  });
  await prisma.user.upsert({
    where: { email: "ashu.sharma@clashhire.internal" },
    update: { name: "Ashu Sharma", passwordHash },
    create: { email: "ashu.sharma@clashhire.internal", name: "Ashu Sharma", passwordHash, role: "STUDENT" },
  });

  // Recruiter users
  const recruiter = await prisma.user.upsert({
    where: { email: "recruiter@example.test" },
    update: { name: "Priya Sharma", passwordHash },
    create: { email: "recruiter@example.test", name: "Priya Sharma", passwordHash, role: "RECRUITER" },
  });
  await prisma.user.upsert({
    where: { email: "priya.recruiter@clashhire.internal" },
    update: { name: "Priya Sharma", passwordHash },
    create: { email: "priya.recruiter@clashhire.internal", name: "Priya Sharma", passwordHash, role: "RECRUITER" },
  });

  const company = await prisma.company.upsert({
    where: { slug: "nexora-technologies" },
    update: { name: "Nexora Technologies" },
    create: {
      name: "Nexora Technologies",
      slug: "nexora-technologies",
      website: "https://nexora.tech",
      description: "Pioneering distributed software systems and AI development tools.",
    },
  });

  await prisma.companyMembership.upsert({
    where: { userId_companyId: { userId: recruiter.id, companyId: company.id } },
    update: {},
    create: { userId: recruiter.id, companyId: company.id, role: "OWNER" },
  });

  // Clean up any old sample companies if they exist
  await prisma.company.deleteMany({ where: { slug: "sample-company" } }).catch(() => {});

  const existingJob = await prisma.job.findFirst({
    where: { companyId: company.id, title: "Full Stack Software Engineer Intern" },
  });
  if (!existingJob) {
    await prisma.job.create({
      data: {
        companyId: company.id,
        createdById: recruiter.id,
        title: "Full Stack Software Engineer Intern",
        description: "Join our core engineering team to build scalable distributed web applications, cloud microservices, and AI-driven interfaces. Looking for solid algorithmic fundamentals, TypeScript proficiency, and product intuition.",
        skills: ["TypeScript", "React", "PostgreSQL", "Node.js", "Algorithms"],
        status: "PUBLISHED",
        location: "Bengaluru · Hybrid",
        publishedAt: new Date(),
      },
    });
  }

  const existingDrive = await prisma.recruitmentDrive.findFirst({
    where: { companyId: company.id, title: "2026 National Campus Engineering Drive" },
  });
  const driveAccessKey = "HIRE2026";
  const demoDriveKeyHash = createHmac("sha256", process.env.SESSION_SECRET || "clashhire-drive-key-hash-dev").update(driveAccessKey).digest("hex");

  if (!existingDrive) {
    await prisma.recruitmentDrive.create({
      data: {
        companyId: company.id,
        createdById: recruiter.id,
        title: "2026 National Campus Engineering Drive",
        roleTitle: "Software Engineer Intern",
        description: "Comprehensive skills-first campus hiring campaign. Candidates complete proctored webcam verification, behavioral situational responses, and live coding challenges. Access key: HIRE2026.",
        location: "Remote / Pan-India",
        status: "OPEN",
        accessKeyHash: demoDriveKeyHash,
        codingQuestionSlugs: ["two-sum", "valid-parentheses", "maximum-subarray", "binary-search"],
        behavioralQuestions: [
          "Describe a challenging technical project you built, focusing on key architecture choices.",
          "Tell us about a critical production bug or algorithmic bottleneck you investigated and resolved.",
        ],
      },
    });
  } else {
    await prisma.recruitmentDrive.update({
      where: { id: existingDrive.id },
      data: { accessKeyHash: demoDriveKeyHash, status: "OPEN" },
    });
  }

  console.log("Database seeded successfully with Ashu Sharma (Student), Sarah Jenkins (Recruiter), and System Administrator.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

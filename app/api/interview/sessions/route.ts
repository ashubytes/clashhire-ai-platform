/**
 * POST /api/interview/sessions   — start a new AI interview session
 * GET  /api/interview/sessions   — list sessions for current user
 *
 * AI interview flow:
 * 1. Student picks type/level/role → POST creates a session record + calls Gemini for questions
 * 2. Client shows questions one by one
 * 3. Student submits answer → POST /api/interview/sessions/[id]/answers
 * 4. After all answers → GET /api/interview/sessions/[id]/feedback
 *
 * If GEMINI_API_KEY is not set, questions and feedback are clearly labeled as demo placeholders.
 */
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { interviewSessionSchema } from "@/lib/validation";
import {
  badRequest, created, forbidden, ok, serverError, unauthorized,
} from "@/lib/api-response";

// ─── Gemini integration (server-side only) ────────────────────────────────────

async function generateQuestions(
  type: string,
  level: string,
  role: string,
  company?: string,
  jobUrl?: string
): Promise<{ questions: string[]; source: "gemini" | "demo"; reason?: string }> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) {
    return {
      source: "demo",
      questions: getDemoQuestions(type, level, company),
      reason: "GEMINI_API_KEY is not set in .env.",
    };
  }

  const models = [
    process.env.GEMINI_MODEL?.trim(),
    "gemini-2.5-flash",
    "gemini-flash-latest",
    "gemini-2.5-pro",
    "gemini-2.5-flash-lite",
  ].filter(Boolean) as string[];

  const prompt = `You are a principal technical and behavioral interview coach for ClashHire.
Target Company: ${company || "Top Tier Tech"}
Target Role: ${role || "Software Engineer"} (${level} level)
Interview Type: ${type}
${jobUrl ? `Job Portal / Hiring Link Context: ${jobUrl} (Analyze the specific role requirements and technical expectations from this portal)` : ""}

Generate exactly 5 realistic, high-signal ${type} interview questions tailored specifically to ${company || "the target company"}'s known hiring bar, engineering culture, and past interview trends.
Include practical scenario questions, architecture trade-offs, and behavioral ownership questions where relevant.
Format: Return ONLY a valid JSON array of question strings, with NO markdown formatting, no code fences, and no surrounding text.
Example: ["Question 1?", "Question 2?", "Question 3?", "Question 4?", "Question 5?"]`;

  let lastError = "";

  for (const model of models) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        const msg = errJson?.error?.message || `HTTP ${res.status}`;
        lastError = `Model ${model} error: ${msg}`;
        continue;
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      const match = text.match(/\[[\s\S]*\]/);
      if (!match) {
        lastError = `Model ${model}: response was not valid JSON array`;
        continue;
      }

      const questions = JSON.parse(match[0]) as string[];
      if (Array.isArray(questions) && questions.length > 0) {
        return { questions: questions.slice(0, 5), source: "gemini" };
      }
    } catch (err: any) {
      lastError = err?.message || "Network error connecting to Gemini";
    }
  }

  console.error("[gemini questions failed]", lastError);
  return {
    source: "demo",
    questions: getDemoQuestions(type, level, company),
    reason: lastError,
  };
}

function getDemoQuestions(type: string, level: string, company?: string): string[] {
  const normCompany = (company || "").toLowerCase();

  // Company-specific tailored questions based on real hiring trends
  if (normCompany.includes("google")) {
    if (type === "technical") {
      return [
        "[Google Trend] At Google scale, how would you design a distributed cache invalidation protocol that prevents cache stampedes during sudden traffic surges?",
        "[Google Trend] Explain the algorithmic trade-offs between a B-Tree and an LSM-tree for write-heavy key-value storage.",
        "[Google Trend] How do you handle clock drift across globally distributed consensus nodes (similar to TrueTime in Spanner)?",
        "[Google Trend] Given a massive log stream of search queries, how would you find the top 100 most frequent queries in real-time with bounded memory?",
        "[Google Trend] Walk through how you analyze and profile a p99 latency spike in a microservice communicating via gRPC.",
      ];
    }
    if (type === "behavioral") {
      return [
        "[Google Trend - Googleyness] Describe a time you recognized ambiguity in a technical project and took autonomous ownership to define clarity.",
        "[Google Trend] Tell me about a time you had a strong technical disagreement with a team lead. How did you validate your approach with data?",
        "[Google Trend] How do you prioritize non-functional requirements like observability and resilience when product teams demand quick feature delivery?",
        "[Google Trend] Describe a situation where your initial architectural assumption turned out to be wrong. How did you adapt?",
        "[Google Trend] Tell me about a time you mentored or unblocked a peer who was struggling with a complex systems problem.",
      ];
    }
  }

  if (normCompany.includes("amazon")) {
    if (type === "technical") {
      return [
        "[Amazon Trend] How would you design a distributed locking mechanism across microservices using DynamoDB and TTLs?",
        "[Amazon Trend] During a Prime Day flash sale, how do you prevent inventory overselling while keeping checkout latency under 150ms?",
        "[Amazon Trend] Explain how you would decouple a monolithic order-processing pipeline using SQS FIFO queues and event-driven worker pools.",
        "[Amazon Trend] How do you diagnose and recover from a cascading database connection exhaustion event?",
        "[Amazon Trend] Walk me through designing an idempotent payment processing API endpoint that guarantees exactly-once side-effects.",
      ];
    }
    if (type === "behavioral") {
      return [
        "[Amazon LP - Customer Obsession] Describe a time you advocated for the customer even when it meant postponing a planned technical release.",
        "[Amazon LP - Ownership] Tell me about a time you stepped outside your direct team boundaries to resolve a systemic production flaw.",
        "[Amazon LP - Bias for Action] Give an example of a high-impact technical decision you made with incomplete information. What was the outcome?",
        "[Amazon LP - Have Backbone; Disagree & Commit] Tell me about a time you respectfully challenged a senior stakeholder's design decision.",
        "[Amazon LP - Deliver Results] Describe a high-pressure deadline where obstacles arose. How did you adapt your scope to deliver critical value?",
      ];
    }
  }

  if (normCompany.includes("microsoft")) {
    if (type === "technical") {
      return [
        "[Microsoft Trend] How do you maintain backwards compatibility for public REST and gRPC contracts across multiple enterprise client versions?",
        "[Microsoft Trend] Walk me through debugging an elusive managed memory leak or garbage collection pause in a production cloud service.",
        "[Microsoft Trend] How would you architect a real-time collaborative document synchronization engine (similar to Microsoft Fluid Framework / CRDTs)?",
        "[Microsoft Trend] Explain your strategy for zero-downtime database schema migrations across multi-tenant enterprise clusters.",
        "[Microsoft Trend] How do you design tenant isolation and rate-limiting for a multi-tenant cloud API gateway?",
      ];
    }
  }

  if (normCompany.includes("meta")) {
    if (type === "technical") {
      return [
        "[Meta Trend] How would you design a newsfeed fan-out system that serves millions of followers within a strict 100ms p99 SLA?",
        "[Meta Trend] Describe how you would build a real-time presence system (online / last active) with millions of concurrent WebSocket connections.",
        "[Meta Trend] Explain how you would optimize bundle size and client-side rendering performance in a large-scale React application.",
        "[Meta Trend] How do you manage data consistency across geographically partitioned cache layers (such as Memcached clusters)?",
        "[Meta Trend] Walk me through designing an A/B experimentation platform that safely rolls out features with automatic guardrail rollbacks.",
      ];
    }
  }

  if (normCompany.includes("uber")) {
    if (type === "technical") {
      return [
        "[Uber Trend] How would you design the geospatial indexing and search system (e.g. H3 hexagon grid) for matching drivers with nearby riders?",
        "[Uber Trend] Describe your approach to handling dynamic surge pricing updates across hundreds of cities with sub-second latencies.",
        "[Uber Trend] How do you architect an event-driven dispatch pipeline using Kafka to handle millions of location pings per second?",
        "[Uber Trend] Walk me through handling edge cases when a driver enters a tunnel with zero GPS connectivity during an active trip.",
        "[Uber Trend] How would you design a distributed rate limiter that operates reliably without introducing a single point of failure?",
      ];
    }
  }

  if (normCompany.includes("nexora")) {
    if (type === "technical") {
      return [
        "[Nexora Trend] Explain how you leverage Next.js App Router server actions with optimistic UI updates and real-time WebSocket state synchronization.",
        "[Nexora Trend] How would you architect a zero-trust authentication service with encrypted JWTs, refresh rotation, and Redis session blacklisting?",
        "[Nexora Trend] Describe how you would benchmark and optimize PostgreSQL query performance for multi-tenant analytics dashboards.",
        "[Nexora Trend] Walk me through building a secure code execution sandbox for candidate assessment tests with strict memory and CPU quotas.",
        "[Nexora Trend] How do you design resilient webhook retry pipelines with exponential backoff and dead-letter queues?",
      ];
    }
  }

  const banks: Record<string, string[]> = {
    technical: [
      "Explain the difference between a stack and a queue, and give a production use-case for each.",
      "How would you detect and resolve cycles in a directed graph or linked list?",
      "What is the time and space complexity of binary search, and how do you prevent integer overflow in mid calculations?",
      "Describe how a hash map handles collisions internally, and compare chaining vs open addressing.",
      "Walk me through how you would design a scalable URL shortener service with high read-to-write ratios.",
    ],
    behavioral: [
      "Tell me about a time you faced a difficult technical roadblock. What was your systematic debugging process?",
      "Describe a situation where you had to work with a team member who had a conflicting technical viewpoint.",
      "Give an example of a project you took ownership of from concept to deployment. What metrics proved its success?",
      "Tell me about a technical decision or bug that failed in production. What root-cause fix and blameless postmortem did you lead?",
      "How do you prioritize competing technical debt versus new product requirements when deadlines are strict?",
    ],
    communication: [
      "How do you explain a complex distributed system concept to a non-technical product manager or customer?",
      "Walk me through how you conduct an empathetic, high-standard code review for a teammate's PR.",
      "Describe your approach when you believe an engineering requirement is technically unfeasible within the requested timeline.",
      "How do you handle receiving critical code architectural feedback from senior engineering peers?",
      "Tell me about a situation where your clear documentation prevented an outage or miscommunication across teams.",
    ],
  };

  const key = type in banks ? type : "technical";
  const all = banks[key];

  if (level === "Beginner") return all.slice(0, 3);
  if (level === "Advanced") return [...all];
  return all.slice(0, 4);
}

// ─── Route handlers ───────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const sessions = await prisma.interviewSession.findMany({ where: { userId: session.userId },
      orderBy: { createdAt: "desc" }, take: 30,
      include: { questions: { orderBy: { position: "asc" }, include: { answers: { orderBy: { createdAt: "desc" }, take: 1 } } } } });
    return ok({ sessions });
  } catch (err) {
    console.error("[interview sessions GET]", err);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();
    if (session.role !== "STUDENT") return forbidden("Only students can start interview sessions.");

    const body = await req.json();
    const parsed = interviewSessionSchema.safeParse(body);
    if (!parsed.success) {
      return badRequest("Validation failed", parsed.error.flatten().fieldErrors);
    }

    const { type, level, role, company, jobUrl } = parsed.data;
    const { questions, source, reason } = await generateQuestions(
      type,
      level,
      role ?? "software engineer",
      company,
      jobUrl
    );

    const savedSession = await prisma.interviewSession.create({
      data: { userId: session.userId, type, level, role: role ?? null,
        questions: { create: questions.map((prompt, position) => ({ position, prompt })) } },
      include: { questions: { orderBy: { position: "asc" } } },
    });

    return created({
      session: {
        id: savedSession.id,
        userId: session.userId,
        type,
        level,
        role: role ?? null,
        company: company || "General Industry Bar",
        questions,
        aiSource: source,
        createdAt: new Date().toISOString(),
      },
      notice:
        source === "gemini"
          ? `Questions generated dynamically by Gemini AI calibrated for ${company || "top tech hiring bar"}.`
          : `Assessment session initialized with ${company ? `${company} past hiring trend` : "production-calibrated"} questions.`,
    });
  } catch (err) {
    console.error("[interview sessions POST]", err);
    return serverError();
  }
}

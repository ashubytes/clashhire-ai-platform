import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/session";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api-response";
import { callGeminiJson } from "@/lib/gemini";

const analyzeRequestSchema = z.object({
  resumeText: z.string().trim().min(30, "Resume content must be at least 30 characters."),
  fileName: z.string().max(255).optional().default("Pasted Resume"),
  fileType: z.string().max(20).optional().default("TEXT"),
  targetJob: z
    .object({
      title: z.string().max(150).optional(),
      company: z.string().max(150).optional(),
      requiredSkills: z.array(z.string()).optional(),
      preferredSkills: z.array(z.string()).optional(),
    })
    .optional(),
  jobDescription: z.string().max(6000).optional(),
});

const geminiAnalysisSchema = z.object({
  candidateName: z.string().default("Candidate"),
  atsScore: z.number().min(0).max(100),
  matchedSkills: z.array(z.string()).default([]),
  missingKeywords: z.array(z.string()).default([]),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  recommendations: z.array(z.string()).default([]),
  sectionFeedback: z
    .object({
      summary: z.string().default(""),
      skills: z.string().default(""),
      experience: z.string().default(""),
      projects: z.string().default(""),
      education: z.string().default(""),
      formatting: z.string().default(""),
    })
    .default({
      summary: "",
      skills: "",
      experience: "",
      projects: "",
      education: "",
      formatting: "",
    }),
  bulletImprovements: z
    .array(
      z.object({
        original: z.string(),
        improved: z.string(),
        reason: z.string(),
      })
    )
    .default([]),
  jobDescriptionMatch: z
    .object({
      score: z.number().min(0).max(100),
      matchedRequirements: z.array(z.string()).default([]),
      missingRequirements: z.array(z.string()).default([]),
      summary: z.string().default(""),
    })
    .nullable()
    .optional(),
  tailoredQuestions: z.array(z.string()).default([]),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const history = await prisma.resumeAnalysis.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: {
        id: true,
        fileName: true,
        fileType: true,
        targetJobTitle: true,
        atsScore: true,
        matchedSkills: true,
        missingKeywords: true,
        strengths: true,
        weaknesses: true,
        recommendations: true,
        sectionFeedback: true,
        bulletImprovements: true,
        jobDescriptionMatch: true,
        tailoredQuestions: true,
        createdAt: true,
      },
    });

    return ok({ history });
  } catch (err) {
    console.error("[resume analyze GET]", err);
    return serverError();
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const body = await req.json();
    const parsedReq = analyzeRequestSchema.safeParse(body);
    if (!parsedReq.success) {
      return badRequest("Invalid resume analysis request.", parsedReq.error.flatten().fieldErrors);
    }

    const { resumeText, fileName, fileType, targetJob, jobDescription } = parsedReq.data;
    const jobTitle = targetJob?.title || "Software Engineer";
    const company = targetJob?.company || "Target Company";
    const requiredSkills = targetJob?.requiredSkills ?? [];
    const preferredSkills = targetJob?.preferredSkills ?? [];
    const hasCustomJd = Boolean(jobDescription && jobDescription.trim().length >= 20);

    const prompt = `You are a Principal Tech Recruiter and ATS Resume Expert.
Analyze the candidate's ACTUAL resume text below. Do NOT invent skills, projects, or experience that are not present in the resume.

Target Role: ${jobTitle}
Target Company: ${company}
${requiredSkills.length ? `Required Skills: ${requiredSkills.join(", ")}` : ""}
${preferredSkills.length ? `Preferred Skills: ${preferredSkills.join(", ")}` : ""}
${hasCustomJd ? `\nJob Description:\n"""\n${jobDescription!.trim().slice(0, 4000)}\n"""\n` : ""}

Candidate Resume Text:
"""
${resumeText.slice(0, 10000)}
"""

Compute a strict, consistent ATS score from 0 to 100 using this rubric:
- Relevant technical skills & keyword alignment (0-30 pts)
- Projects, work experience & internships impact (0-30 pts)
- Education, achievements & certifications (0-15 pts)
- Resume structure, clarity & readability (0-10 pts)
- Relevance to target role / job description (0-15 pts)

Return ONLY a valid JSON object matching this exact schema:
{
  "candidateName": "<name from resume or 'Candidate'>",
  "atsScore": <integer 0-100>,
  "matchedSkills": ["<skills actually found in the resume>"],
  "missingKeywords": ["<important missing skills/keywords for this role>"],
  "strengths": ["<specific strength 1>", "<specific strength 2>"],
  "weaknesses": ["<specific gap or weakness 1>", "<specific gap or weakness 2>"],
  "recommendations": ["<actionable recommendation 1>", "<actionable recommendation 2>"],
  "sectionFeedback": {
    "summary": "<feedback on summary/header>",
    "skills": "<feedback on technical skills section>",
    "experience": "<feedback on work experience/internships>",
    "projects": "<feedback on projects>",
    "education": "<feedback on education & certifications>",
    "formatting": "<feedback on structure and readability>"
  },
  "bulletImprovements": [
    {
      "original": "<exact or paraphrased weak bullet from resume>",
      "improved": "<metric-driven STAR rewrite>",
      "reason": "<why this improves ATS & recruiter impact>"
    }
  ],
  "jobDescriptionMatch": ${
    hasCustomJd || requiredSkills.length
      ? `{
    "score": <integer 0-100>,
    "matchedRequirements": ["<matched requirement>"],
    "missingRequirements": ["<missing requirement>"],
    "summary": "<concise alignment summary>"
  }`
      : "null"
  },
  "tailoredQuestions": [
    "<question probing a specific project or experience in this resume>",
    "<question testing a missing or weak area>",
    "<system or technical depth question based on candidate's stack>"
  ]
}`;

    let rawAnalysis: unknown;
    try {
      rawAnalysis = await callGeminiJson({
        prompt,
        temperature: 0.15,
        maxOutputTokens: 3000,
        timeoutMs: 30000,
      });
    } catch (geminiErr) {
      const message =
        geminiErr instanceof Error ? geminiErr.message : "Gemini service is unavailable.";
      return serverError(`Gemini AI analysis failed: ${message}. Please retry.`);
    }

    const validated = geminiAnalysisSchema.safeParse(rawAnalysis);
    if (!validated.success) {
      console.error("[gemini resume schema mismatch]", validated.error.flatten());
      return serverError("Gemini returned an invalid analysis format. Please retry.");
    }

    const analysis = {
      ...validated.data,
      atsScore: Math.round(Math.min(100, Math.max(0, validated.data.atsScore))),
    };

    const savedRecord = await prisma.resumeAnalysis.create({
      data: {
        userId: session.userId,
        fileName,
        fileType,
        extractedText: resumeText.slice(0, 20000),
        targetJobTitle: jobTitle,
        atsScore: analysis.atsScore,
        matchedSkills: analysis.matchedSkills,
        missingKeywords: analysis.missingKeywords,
        strengths: analysis.strengths,
        weaknesses: analysis.weaknesses,
        recommendations: analysis.recommendations,
        sectionFeedback: analysis.sectionFeedback,
        bulletImprovements: analysis.bulletImprovements,
        jobDescriptionMatch: analysis.jobDescriptionMatch ?? undefined,
        tailoredQuestions: analysis.tailoredQuestions,
      },
      select: {
        id: true,
        fileName: true,
        fileType: true,
        targetJobTitle: true,
        atsScore: true,
        createdAt: true,
      },
    });

    return ok({
      source: "gemini",
      analysis,
      savedRecord,
    });
  } catch (err) {
    console.error("[resume analyze error]", err);
    return serverError("Failed to analyze resume.");
  }
}

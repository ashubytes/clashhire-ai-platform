/**
 * Validation helpers using Zod.
 * Keeps all input schemas in one place.
 */
import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  role: z.enum(["STUDENT", "RECRUITER"]).default("STUDENT"),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  requiredRole: z.enum(["STUDENT", "RECRUITER", "ADMIN"]).optional(),
});

export const profileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  bio: z.string().max(1000).optional(),
  skills: z.array(z.string().min(1).max(50)).max(30).optional(),
  avatarUrl: z.string().url().max(500).optional().or(z.literal("")),
}).strict();

export const forgotPasswordSchema = z.object({ email: z.string().email() });
export const resetPasswordSchema = z.object({
  token: z.string().min(32).max(256),
  password: z.string().min(8).max(128),
});

export const jobSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(5000),
  location: z.string().max(120).optional(),
  jobType: z.enum(["Full-time", "Internship", "Part-time", "Contract"]).optional(),
  experienceLevel: z.string().max(80).optional(),
  salaryRange: z.string().max(80).optional(),
  deadline: z.string().datetime().optional().or(z.literal("")).nullable(),
  skills: z.array(z.string().max(50)).max(20).default([]),
  status: z.enum(["DRAFT", "PUBLISHED", "PAUSED", "CLOSED"]).default("DRAFT"),
});

export const quizQuestionSchema = z.object({
  prompt: z.string().min(3).max(2000),
  options: z.array(z.string().min(1).max(500)).min(2).max(6),
  correctOptionIndex: z.number().int().min(0).max(5),
  marks: z.number().int().min(1).max(100).default(1),
  explanation: z.string().max(1000).optional(),
}).refine((q) => q.correctOptionIndex < q.options.length, {
  message: "Correct option index must point to a valid option.",
  path: ["correctOptionIndex"],
});

export const quizSchema = z.object({
  title: z.string().min(3).max(140),
  description: z.string().min(5).max(3000),
  instructions: z.string().max(3000).optional(),
  durationMinutes: z.number().int().min(5).max(180).default(30),
  status: z.enum(["DRAFT", "PUBLISHED", "CLOSED"]).default("DRAFT"),
  questions: z.array(quizQuestionSchema).min(1, "Add at least one question.").max(100),
});

export const quizSubmissionSchema = z.object({
  answers: z.array(z.number().int().min(-1).max(5)).min(1),
});

export const recruitmentDriveSchema = z.object({
  title: z.string().min(3).max(120),
  roleTitle: z.string().min(2).max(120),
  description: z.string().min(10).max(5000),
  location: z.string().max(120).optional(),
  status: z.enum(["DRAFT", "OPEN", "CLOSED"]).default("DRAFT"),
  accessKey: z.string().min(6).max(64),
  opensAt: z.string().datetime().optional().or(z.literal("")),
  closesAt: z.string().datetime().optional().or(z.literal("")),
  codingQuestionSlugs: z.array(z.string().max(80)).max(20).default([]),
  behavioralQuestions: z.array(z.string().min(5).max(1000)).max(10).default([]),
}).refine((value) => !value.opensAt || !value.closesAt || new Date(value.closesAt) > new Date(value.opensAt), {
  message: "The application deadline must be after the opening date.",
  path: ["closesAt"],
});

export const driveApplicationSchema = z.object({
  behavioralAnswers: z.array(z.string().min(1).max(5000)).max(10).default([]),
  accessKey: z.string().min(1).max(64),
  cameraCheckPassed: z.literal(true),
  proctoringEvents: z.array(z.string().max(200)).max(200).default([]),
});

export const applicationSchema = z.object({
  jobId: z.string().cuid(),
  coverNote: z.string().max(2000).optional(),
});

export const applicationStatusSchema = z.object({
  status: z.enum([
    "APPLIED",
    "SCREENING",
    "ASSESSMENT",
    "INTERVIEW",
    "OFFER",
    "REJECTED",
    "WITHDRAWN",
  ]),
  recruiterNotes: z.string().max(2000).optional(),
});

export const interviewSessionSchema = z.object({
  type: z.enum(["technical", "behavioral", "communication"]),
  level: z.enum(["Beginner", "Intermediate", "Advanced"]),
  role: z.string().max(100).optional(),
  company: z.string().max(100).optional(),
  jobUrl: z.string().max(500).optional(),
});

export const interviewAnswerSchema = z.object({
  sessionId: z.string().cuid(),
  questionIndex: z.number().int().min(0),
  answer: z.string().min(1).max(10000),
});

export const createRoomSchema = z.object({
  language: z.enum(["cpp", "java", "c", "javascript", "python"]).default("cpp"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("easy"),
  durationMinutes: z.number().int().min(5).max(120).default(15),
  mode: z.enum(["FRIEND_VS_FRIEND", "STUDENT_VS_AI"]).default("FRIEND_VS_FRIEND"),
  aiLevel: z.enum(["ROOKIE", "PRO", "BEAST"]).optional(),
  problemSlug: z.string().max(80).optional(),
});

export const joinRoomSchema = z.object({
  code: z.string().min(4).max(12).toUpperCase(),
});

export const codeSubmitSchema = z.object({
  matchId: z.string().cuid(),
  code: z.string().min(1).max(50000),
  language: z.string().max(30),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type JobInput = z.infer<typeof jobSchema>;
export type ApplicationInput = z.infer<typeof applicationSchema>;
export type ApplicationStatusInput = z.infer<typeof applicationStatusSchema>;
export type InterviewSessionInput = z.infer<typeof interviewSessionSchema>;
export type InterviewAnswerInput = z.infer<typeof interviewAnswerSchema>;
export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type JoinRoomInput = z.infer<typeof joinRoomSchema>;
export type CodeSubmitInput = z.infer<typeof codeSubmitSchema>;

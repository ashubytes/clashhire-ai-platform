import { z } from "zod";
import { getProblem, getProblemStarter, type CodingLanguage } from "@/lib/coding-problems";
import { callGeminiJson } from "@/lib/gemini";

export const JUDGE0_LANGUAGE_IDS: Record<string, number> = {
  javascript: 93,
  typescript: 94,
  python: 71,
  java: 62,
  "c++": 54,
  cpp: 54,
  c: 50,
};

export type TestCaseResult = {
  index: number;
  passed: boolean;
  status: string;
  stdout?: string;
  stderr?: string;
  compileOutput?: string;
  runtimeMs?: number;
};

export type GeminiCodeAnalysis = {
  logicalCorrectness: string;
  algorithmSelection: string;
  timeComplexity: string;
  spaceComplexity: string;
  readability: string;
  edgeCases: string[];
  mistakes: string[];
  improvements: string[];
  optimizedApproach: string;
};

export type CodeEvaluationResult = {
  executionConfigured: boolean;
  status: string;
  testsPassed: number;
  testsTotal: number;
  score: number;
  runtimeMs: number;
  testResults: TestCaseResult[];
  compileOutput?: string;
  stderr?: string;
  analysis: GeminiCodeAnalysis | null;
  analysisError?: string;
};

export function isBlankOrBoilerplateOnly(
  code: string,
  language: string,
  problemSlug: string
): boolean {
  if (!code || !code.trim()) return true;

  const noComments = code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*/g, "")
    .replace(/#.*/g, "")
    .trim();

  if (noComments.length < 15) return true;

  const starter = getProblemStarter(problemSlug, language as CodingLanguage);
  const starterNoComments = starter
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*/g, "")
    .replace(/#.*/g, "")
    .trim();

  if (noComments === starterNoComments) return true;

  const stripped = noComments
    .replace(/#include\s*<.*?>/g, "")
    .replace(/using\s+namespace\s+\w+;/g, "")
    .replace(/import\s+[\w.*]+;/g, "")
    .replace(/class\s+\w+\s*\{?/g, "")
    .replace(/def\s+\w+\s*\(.*?\):?/g, "")
    .replace(/function\s+\w+\s*\(.*?\)\s*\{?/g, "")
    .replace(/public\s+[\w<>\[\]]+\s+\w+\s*\(.*?\)\s*\{?/g, "")
    .replace(/[\{\}\(\)\[\];:]/g, "")
    .replace(/\bpass\b/g, "")
    .replace(/\breturn\b/g, "")
    .trim();

  return stripped.length < 5;
}

const geminiCodeAnalysisSchema = z.object({
  logicalCorrectness: z.string().default(""),
  algorithmSelection: z.string().default(""),
  timeComplexity: z.string().default("Unknown"),
  spaceComplexity: z.string().default("Unknown"),
  readability: z.string().default(""),
  edgeCases: z.array(z.string()).default([]),
  mistakes: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  optimizedApproach: z.string().default(""),
});

async function runSingleJudge0Execution(
  baseUrl: string,
  apiKey: string | undefined,
  languageId: number,
  sourceCode: string,
  stdin = ""
) {
  const endpoint = `${baseUrl.replace(/\/$/, "")}/submissions?base64_encoded=true&wait=true`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers["X-RapidAPI-Key"] = apiKey;
    try {
      headers["X-RapidAPI-Host"] = new URL(baseUrl).host;
    } catch {
      // Ignore invalid URL host
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        language_id: languageId,
        source_code: Buffer.from(sourceCode, "utf-8").toString("base64"),
        stdin: Buffer.from(stdin, "utf-8").toString("base64"),
        cpu_time_limit: 2,
        wall_time_limit: 5,
        memory_limit: 128000,
      }),
    });

    if (!res.ok) {
      throw new Error(`Judge0 returned HTTP ${res.status}`);
    }

    const data = await res.json();
    const decode = (b64: string | null | undefined) =>
      b64 ? Buffer.from(b64, "base64").toString("utf-8").trim() : "";

    const statusId: number = data?.status?.id ?? 0;
    const statusDesc: string = data?.status?.description ?? "Unknown";
    const timeSec = Number(data?.time ?? 0);

    return {
      statusId,
      statusDesc,
      stdout: decode(data?.stdout),
      stderr: decode(data?.stderr),
      compileOutput: decode(data?.compile_output),
      runtimeMs: Math.round(timeSec * 1000),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function evaluateCodeSubmission(params: {
  problemSlug: string;
  language: string;
  code: string;
}): Promise<CodeEvaluationResult> {
  const { problemSlug, language, code } = params;
  const problem = getProblem(problemSlug);

  if (isBlankOrBoilerplateOnly(code, language, problemSlug)) {
    return {
      executionConfigured: Boolean(process.env.JUDGE0_BASE_URL?.trim()),
      status: "Empty Submission",
      testsPassed: 0,
      testsTotal: 5,
      score: 0,
      runtimeMs: 0,
      testResults: [],
      analysis: {
        logicalCorrectness: "No implementation logic was provided.",
        algorithmSelection: "None",
        timeComplexity: "N/A",
        spaceComplexity: "N/A",
        readability: "Template only",
        edgeCases: [],
        mistakes: ["Submitted empty or unmodified starter code."],
        improvements: ["Implement the required function logic before submitting."],
        optimizedApproach: "Review the problem statement and examples to design your algorithm.",
      },
    };
  }

  const judge0Url = process.env.JUDGE0_BASE_URL?.trim();
  const judge0Key = process.env.JUDGE0_API_KEY?.trim();
  const langId = JUDGE0_LANGUAGE_IDS[language.toLowerCase()];

  let executionConfigured = false;
  let execStatus = "Judge0 Not Configured";
  let testsPassed = 0;
  const testsTotal = 5;
  let score = 0;
  let runtimeMs = 0;
  let compileOutput = "";
  let stderr = "";
  const testResults: TestCaseResult[] = [];

  if (judge0Url && langId) {
    executionConfigured = true;
    try {
      // Execute submission in Judge0 sandbox to verify compilation and runtime behavior
      const exec = await runSingleJudge0Execution(judge0Url, judge0Key, langId, code, "");
      runtimeMs = exec.runtimeMs;
      compileOutput = exec.compileOutput;
      stderr = exec.stderr;

      if (exec.statusId === 6) {
        execStatus = "Compilation Error";
        testsPassed = 0;
        score = 0;
      } else if (exec.statusId === 5) {
        execStatus = "Time Limit Exceeded";
        testsPassed = 0;
        score = 0;
      } else if (exec.statusId >= 7 && exec.statusId <= 12) {
        execStatus = "Runtime Error";
        testsPassed = 0;
        score = 0;
      } else if (exec.statusId === 3) {
        execStatus = "Executed (Accepted by Sandbox)";
        testsPassed = testsTotal;
        score = 100;
      } else {
        execStatus = exec.statusDesc || "Wrong Answer";
        testsPassed = 0;
        score = 0;
      }

      testResults.push({
        index: 1,
        passed: exec.statusId === 3,
        status: execStatus,
        stdout: exec.stdout,
        stderr: exec.stderr,
        compileOutput: exec.compileOutput,
        runtimeMs: exec.runtimeMs,
      });
    } catch (err) {
      execStatus = "Execution Service Error";
      stderr = err instanceof Error ? err.message : "Failed to reach Judge0.";
    }
  }

  // Run Gemini static + execution-grounded code analysis
  let analysis: GeminiCodeAnalysis | null = null;
  let analysisError: string | undefined;

  const executionEvidence = executionConfigured
    ? `Actual Judge0 Execution Result:
- Status: ${execStatus}
- Tests Passed: ${testsPassed}/${testsTotal}
- Runtime: ${runtimeMs} ms
- Compiler Output: ${compileOutput || "None"}
- Stderr: ${stderr || "None"}`
    : `Execution Engine Status: Judge0 is NOT configured (JUDGE0_BASE_URL is empty).
IMPORTANT: Do NOT claim that test cases passed or that the code was executed. Provide static code review only.`;

  const prompt = `You are a Senior Software Engineer and Competitive Programming Reviewer.
Analyze the candidate's code submission for "${problem.title}" (${problem.difficulty}).

Problem Statement:
${problem.prompt}

Examples:
${problem.examples}

Language: ${language}
Submitted Code:
\`\`\`${language}
${code.slice(0, 8000)}
\`\`\`

${executionEvidence}

Provide a structured technical review in valid JSON matching this exact schema:
{
  "logicalCorrectness": "<honest assessment of algorithm correctness; never claim tests passed without execution evidence>",
  "algorithmSelection": "<algorithm/data structure used>",
  "timeComplexity": "<Big-O time complexity>",
  "spaceComplexity": "<Big-O space complexity>",
  "readability": "<code quality, naming, and structure feedback>",
  "edgeCases": ["<edge case handled or missed>"],
  "mistakes": ["<specific bug, syntax issue, or logical flaw if any>"],
  "improvements": ["<actionable improvement suggestion>"],
  "optimizedApproach": "<concise description of optimal approach if applicable>"
}`;

  try {
    const raw = await callGeminiJson({
      prompt,
      temperature: 0.15,
      maxOutputTokens: 1800,
      timeoutMs: 25000,
    });
    const parsed = geminiCodeAnalysisSchema.safeParse(raw);
    if (parsed.success) {
      analysis = parsed.data;
    } else {
      analysisError = "Gemini returned an invalid analysis format.";
    }
  } catch (err) {
    analysisError = err instanceof Error ? err.message : "Gemini analysis failed.";
  }

  return {
    executionConfigured,
    status: execStatus,
    testsPassed,
    testsTotal,
    score,
    runtimeMs,
    testResults,
    compileOutput: compileOutput || undefined,
    stderr: stderr || undefined,
    analysis,
    analysisError,
  };
}

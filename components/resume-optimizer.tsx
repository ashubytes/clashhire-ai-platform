"use client";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  FileText, CheckCircle2, AlertTriangle, Sparkles, RefreshCw, Upload, Loader2,
  History, RotateCcw, BookOpen, Target, ChevronDown, ChevronUp,
} from "lucide-react";

type TargetJob = {
  title: string;
  company: string;
  requiredSkills: string[];
  preferredSkills: string[];
};

type SectionFeedback = {
  summary?: string;
  skills?: string;
  experience?: string;
  projects?: string;
  education?: string;
  formatting?: string;
};

type JobDescriptionMatch = {
  score: number;
  matchedRequirements: string[];
  missingRequirements: string[];
  summary: string;
};

type AiAnalysisData = {
  candidateName?: string;
  atsScore: number;
  matchedSkills: string[];
  missingKeywords: string[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  sectionFeedback?: SectionFeedback;
  bulletImprovements?: { original: string; improved: string; reason: string }[];
  jobDescriptionMatch?: JobDescriptionMatch | null;
  tailoredQuestions?: string[];
};

type SavedHistoryItem = {
  id: string;
  fileName: string;
  fileType: string;
  targetJobTitle: string | null;
  atsScore: number;
  matchedSkills: string[];
  missingKeywords: string[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  sectionFeedback: SectionFeedback;
  bulletImprovements: { original: string; improved: string; reason: string }[];
  jobDescriptionMatch: JobDescriptionMatch | null;
  tailoredQuestions: string[];
  createdAt: string;
};

const TARGET_JOBS: TargetJob[] = [
  {
    title: "Full Stack Engineer (Intern / New Grad)",
    company: "Tech Company",
    requiredSkills: ["TypeScript", "React", "Next.js", "Node.js", "PostgreSQL", "Data Structures"],
    preferredSkills: ["Docker", "Redis", "CI/CD", "TailwindCSS", "Socket.IO"],
  },
  {
    title: "Backend Platform Engineer",
    company: "Tech Company",
    requiredSkills: ["Node.js", "PostgreSQL", "REST APIs", "Data Structures", "System Design"],
    preferredSkills: ["Go", "Kafka", "Redis", "Kubernetes", "Microservices"],
  },
  {
    title: "Frontend Engineering Specialist",
    company: "Tech Company",
    requiredSkills: ["JavaScript", "TypeScript", "React", "CSS", "Web Performance"],
    preferredSkills: ["Next.js", "Testing", "Accessibility", "GraphQL"],
  },
];

const SAMPLE_RESUME_DEMO = `Alex Rivera
B.Tech Computer Science & Engineering · Class of 2026
Email: alex.rivera@example.edu · GitHub: github.com/alexrivera

TECHNICAL SKILLS:
• Languages: TypeScript, JavaScript, Python, C++, SQL
• Frameworks: React, Next.js, Node.js, Express.js, TailwindCSS
• Databases & Tools: PostgreSQL, Prisma ORM, Redis, Docker, Git, Linux

EXPERIENCE:
• Software Engineering Intern — CloudScale Labs (May 2025 – Aug 2025)
  - Built RESTful APIs in Node.js and PostgreSQL serving 12,000+ daily requests.
  - Reduced dashboard p95 query latency by 38% using composite database indexes.

PROJECTS:
• Real-Time Collaborative Code Editor
  - Implemented WebSocket synchronization with Socket.IO and Monaco Editor.
  - Added automated test-case execution and role-based access control.

EDUCATION & CERTIFICATIONS:
• B.Tech in Computer Science (CGPA: 8.9/10)
• AWS Certified Cloud Practitioner`;

export function ResumeOptimizer() {
  const [selectedJobIdx, setSelectedJobIdx] = useState(0);
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [showJdInput, setShowJdInput] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState("");
  const [uploadedFileType, setUploadedFileType] = useState("TEXT");
  const [parsing, setParsing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [analysis, setAnalysis] = useState<AiAnalysisData | null>(null);
  const [history, setHistory] = useState<SavedHistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/resume/analyze");
      if (!res.ok) return;
      const json = await res.json();
      const items: SavedHistoryItem[] = json?.data?.history ?? [];
      setHistory(items);
    } catch {
      // Ignore silent history fetch error
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  async function runGeminiAnalysis(
    textToAnalyze: string,
    fileNameToSave: string,
    fileTypeToSave: string,
    jobIdx = selectedJobIdx
  ) {
    if (!textToAnalyze || textToAnalyze.trim().length < 30) {
      setErrorMsg("Please upload a valid resume or paste at least 30 characters of resume text.");
      return;
    }

    setErrorMsg("");
    setAiLoading(true);
    try {
      const res = await fetch("/api/resume/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: textToAnalyze,
          fileName: fileNameToSave || "Pasted Resume",
          fileType: fileTypeToSave || "TEXT",
          targetJob: TARGET_JOBS[jobIdx],
          jobDescription: jobDescription.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.data?.analysis) {
        setErrorMsg(json?.error || "Failed to analyze resume with Gemini AI. Please retry.");
        return;
      }
      setAnalysis(json.data.analysis);
      await loadHistory();
    } catch {
      setErrorMsg("Network error while contacting the analysis service. Please retry.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg("");
    setAnalysis(null);
    setParsing(true);
    setUploadedFileName(file.name);
    const ext = file.name.split(".").pop()?.toUpperCase() || "FILE";
    setUploadedFileType(ext);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/resume/parse", {
        method: "POST",
        body: formData,
      });

      const raw = await res.text();
      let json: { data?: { text?: string; fileType?: string }; error?: string } | null = null;
      try {
        json = JSON.parse(raw);
      } catch {
        // Non-JSON error response
      }

      if (!res.ok || !json?.data?.text) {
        setResumeText("");
        setErrorMsg(
          json?.error ||
            `Upload failed (HTTP ${res.status}). Please ensure the server is running and the file is a valid PDF/DOCX.`
        );
        return;
      }

      const extracted = json.data.text as string;
      const detectedType = (json.data.fileType as string) || ext;
      setResumeText(extracted);
      setUploadedFileType(detectedType);
      setParsing(false);

      await runGeminiAnalysis(extracted, file.name, detectedType);
    } catch {
      setResumeText("");
      setErrorMsg("Network error while uploading resume. Please try again.");
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function loadSampleDemo() {
    setErrorMsg("");
    setUploadedFileName("Sample_Demo_Resume.txt");
    setUploadedFileType("DEMO");
    setResumeText(SAMPLE_RESUME_DEMO);
    void runGeminiAnalysis(SAMPLE_RESUME_DEMO, "Sample_Demo_Resume.txt", "DEMO");
  }

  function selectHistoryItem(item: SavedHistoryItem) {
    setErrorMsg("");
    setUploadedFileName(item.fileName);
    setUploadedFileType(item.fileType);
    setAnalysis({
      atsScore: item.atsScore,
      matchedSkills: item.matchedSkills,
      missingKeywords: item.missingKeywords,
      strengths: item.strengths,
      weaknesses: item.weaknesses,
      recommendations: item.recommendations,
      sectionFeedback: item.sectionFeedback,
      bulletImprovements: item.bulletImprovements,
      jobDescriptionMatch: item.jobDescriptionMatch,
      tailoredQuestions: item.tailoredQuestions,
    });
    setShowHistory(false);
  }

  const scoreColor =
    (analysis?.atsScore ?? 0) >= 75
      ? "#80c946"
      : (analysis?.atsScore ?? 0) >= 50
      ? "#f59e0b"
      : "#ef4444";

  return (
    <section className="panel" style={{ marginTop: "24px", padding: "24px", borderRadius: 16 }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, color: "var(--color-brand, #80c946)", letterSpacing: 0.5, marginBottom: 4 }}>
            <FileText size={14} /> AI RESUME & ATS ANALYZER
          </div>
          <h2 style={{ margin: "2px 0 6px", fontSize: "1.35rem", fontWeight: 700 }}>
            Resume-to-Job ATS Analyzer
          </h2>
          <p style={{ margin: 0, fontSize: "12px", color: "var(--color-muted, #71717a)" }}>
            Upload your real PDF, DOCX, or TXT resume to get a Gemini-powered ATS score, section feedback, and keyword gap analysis.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".pdf,.docx,.txt,.md"
            style={{ display: "none" }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={parsing || aiLoading}
            className="button button-lime button-small"
            style={{ fontSize: 11, gap: 6 }}
          >
            {parsing ? (
              <><Loader2 size={13} className="spin" /> Extracting…</>
            ) : (
              <><Upload size={13} /> Upload Resume (PDF/DOCX)</>
            )}
          </button>

          <button
            type="button"
            onClick={() => runGeminiAnalysis(resumeText, uploadedFileName || "Pasted Resume", uploadedFileType)}
            disabled={aiLoading || parsing || resumeText.trim().length < 30}
            className="button button-outline button-small"
            style={{ fontSize: 11, gap: 6, borderColor: "#80c946", color: "#80c946" }}
          >
            {aiLoading ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />}
            {aiLoading ? "Analyzing…" : analysis ? "Re-analyze with AI" : "Analyze with AI"}
          </button>

          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="button button-outline button-small"
            style={{ fontSize: 11, gap: 6 }}
          >
            <History size={13} /> History ({history.length})
          </button>

          <button
            type="button"
            onClick={loadSampleDemo}
            disabled={parsing || aiLoading}
            className="button button-outline button-small"
            style={{ fontSize: 11 }}
            title="Load a demonstration resume to preview the analyzer"
          >
            Demo Sample
          </button>
        </div>
      </div>

      {/* Saved History Drawer */}
      {showHistory && (
        <div style={{ marginBottom: 18, padding: 14, borderRadius: 10, border: "1px solid var(--border-color, #e5e7eb)", background: "var(--panel-bg)" }}>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10 }}>Your Past Resume Analyses</div>
          {history.length === 0 ? (
            <p style={{ margin: 0, fontSize: 12, color: "var(--color-muted, #71717a)" }}>
              No saved resume analyses yet. Upload a resume to generate your first ATS report.
            </p>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectHistoryItem(item)}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid var(--border-color, #e5e7eb)",
                    background: "var(--card-bg, #fff)",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div>
                    <b style={{ fontSize: 12 }}>{item.fileName}</b>
                    <small style={{ display: "block", fontSize: 11, color: "var(--color-muted, #71717a)" }}>
                      {item.targetJobTitle || "General"} · {new Date(item.createdAt).toLocaleString()}
                    </small>
                  </div>
                  <span style={{ fontWeight: 800, fontSize: 13, color: item.atsScore >= 75 ? "#80c946" : item.atsScore >= 50 ? "#f59e0b" : "#ef4444" }}>
                    {item.atsScore}/100
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Error Banner with Retry */}
      {errorMsg && (
        <div style={{ padding: "12px 14px", borderRadius: 8, background: "rgba(239, 68, 68, 0.12)", border: "1px solid rgba(239, 68, 68, 0.35)", color: "#dc2626", fontSize: 12, marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span><AlertTriangle size={14} style={{ display: "inline", verticalAlign: "text-bottom", marginRight: 6 }} />{errorMsg}</span>
          {resumeText.trim().length >= 30 && (
            <button
              type="button"
              onClick={() => runGeminiAnalysis(resumeText, uploadedFileName || "Resume", uploadedFileType)}
              className="button button-outline button-small"
              style={{ fontSize: 11, gap: 4 }}
            >
              <RotateCcw size={12} /> Retry
            </button>
          )}
        </div>
      )}

      {/* Loading Status */}
      {(parsing || aiLoading) && (
        <div style={{ padding: "12px 14px", borderRadius: 8, background: "rgba(128, 201, 70, 0.1)", border: "1px solid rgba(128, 201, 70, 0.3)", color: "#4d7c0f", fontSize: 12, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
          <Loader2 size={14} className="spin" />
          <span>{parsing ? "Extracting text from uploaded document…" : "Running structured ATS & keyword analysis with Google Gemini…"}</span>
        </div>
      )}

      {/* Target Role & Optional Job Description */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <span className="field-label" style={{ fontSize: 11, fontWeight: 700 }}>TARGET JOB ROLE</span>
          <button
            type="button"
            onClick={() => setShowJdInput((v) => !v)}
            style={{ background: "none", border: "none", color: "#4d7c0f", fontSize: 11, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            {showJdInput ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            {showJdInput ? "Hide Custom Job Description" : "+ Paste Custom Job Description"}
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
          {TARGET_JOBS.map((job, idx) => (
            <button
              key={job.title}
              type="button"
              onClick={() => setSelectedJobIdx(idx)}
              style={{
                textAlign: "left",
                padding: "10px 12px",
                borderRadius: 10,
                border: `1.5px solid ${selectedJobIdx === idx ? "var(--color-brand, #80c946)" : "var(--border-color, #e5e7eb)"}`,
                background: selectedJobIdx === idx ? "rgba(128, 201, 70, 0.08)" : "var(--panel-bg)",
                cursor: "pointer",
              }}
            >
              <b style={{ fontSize: 12, display: "block" }}>{job.title}</b>
              <small style={{ fontSize: 11, color: "var(--color-muted, #71717a)" }}>
                {job.requiredSkills.slice(0, 4).join(" · ")}
              </small>
            </button>
          ))}
        </div>

        {showJdInput && (
          <div style={{ marginTop: 10 }}>
            <textarea
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste a specific job description here to compute a tailored job-description match score..."
              rows={3}
              className="text-input"
              style={{ width: "100%", fontSize: 12 }}
            />
          </div>
        )}
      </div>

      {/* Extracted / Editable Resume Text */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <span className="field-label" style={{ fontSize: 11, fontWeight: 700 }}>
            RESUME CONTENT {uploadedFileName ? `· ${uploadedFileName}` : ""}
          </span>
          {resumeText && (
            <small style={{ fontSize: 11, color: "var(--color-muted, #71717a)" }}>
              {resumeText.split(/\s+/).filter(Boolean).length} words
            </small>
          )}
        </div>
        <textarea
          value={resumeText}
          onChange={(e) => setResumeText(e.target.value)}
          placeholder="Upload a PDF, DOCX, or TXT resume above, or paste your resume text here..."
          rows={6}
          className="text-input"
          style={{ width: "100%", fontSize: 12, fontFamily: "inherit" }}
        />
      </div>

      {/* Empty State when no analysis yet */}
      {!analysis && !aiLoading && (
        <div style={{ padding: 24, borderRadius: 12, border: "1px dashed var(--border-color, #d4d4d8)", textAlign: "center", color: "var(--color-muted, #71717a)", fontSize: 13 }}>
          <Target size={24} style={{ margin: "0 auto 8px", opacity: 0.6 }} />
          <div>Upload your resume (PDF or DOCX) or paste your resume text and click <b>Analyze with AI</b> to generate your real ATS score and detailed feedback.</div>
        </div>
      )}

      {/* Real Analysis Results */}
      {analysis && (
        <div style={{ display: "grid", gap: 16 }}>
          {/* Top Score + Skills Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
            <div style={{ padding: 18, borderRadius: 12, border: "1px solid var(--border-color, #e5e7eb)", background: "var(--panel-bg)" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--color-muted, #71717a)" }}>OVERALL ATS SCORE</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, margin: "8px 0" }}>
                <span style={{ fontSize: "2.5rem", fontWeight: 800, color: scoreColor }}>{analysis.atsScore}</span>
                <span style={{ fontSize: 14, color: "var(--color-muted, #71717a)" }}>/ 100</span>
              </div>
              {analysis.candidateName && (
                <div style={{ fontSize: 12, marginBottom: 6 }}>Candidate: <b>{analysis.candidateName}</b></div>
              )}
              {analysis.jobDescriptionMatch && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border-color, #e5e7eb)", fontSize: 12 }}>
                  <b>JD Match: {analysis.jobDescriptionMatch.score}%</b>
                  <p style={{ margin: "4px 0 0", color: "var(--color-muted, #71717a)" }}>{analysis.jobDescriptionMatch.summary}</p>
                </div>
              )}
            </div>

            <div style={{ padding: 18, borderRadius: 12, border: "1px solid var(--border-color, #e5e7eb)", background: "var(--panel-bg)" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#4d7c0f", marginBottom: 8 }}>SKILLS DETECTED ({analysis.matchedSkills.length})</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
                {analysis.matchedSkills.length > 0 ? analysis.matchedSkills.map((s) => (
                  <span key={s} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 999, background: "rgba(128,201,70,0.15)", color: "#3f6212", fontWeight: 600 }}>{s}</span>
                )) : <span style={{ fontSize: 12, color: "var(--color-muted)" }}>None detected</span>}
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#dc2626", marginBottom: 8 }}>MISSING KEYWORDS ({analysis.missingKeywords.length})</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {analysis.missingKeywords.length > 0 ? analysis.missingKeywords.map((k) => (
                  <span key={k} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 999, background: "rgba(239,68,68,0.12)", color: "#b91c1c", fontWeight: 600 }}>{k}</span>
                )) : <span style={{ fontSize: 12, color: "var(--color-muted)" }}>No critical gaps</span>}
              </div>
            </div>
          </div>

          {/* Strengths, Weaknesses, Recommendations */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
            <div style={{ padding: 16, borderRadius: 12, border: "1px solid var(--border-color, #e5e7eb)" }}>
              <b style={{ fontSize: 12, color: "#4d7c0f", display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                <CheckCircle2 size={14} /> Strengths
              </b>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
                {analysis.strengths.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div style={{ padding: 16, borderRadius: 12, border: "1px solid var(--border-color, #e5e7eb)" }}>
              <b style={{ fontSize: 12, color: "#d97706", display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                <AlertTriangle size={14} /> Weaknesses & Gaps
              </b>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
                {analysis.weaknesses.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
            <div style={{ padding: 16, borderRadius: 12, border: "1px solid var(--border-color, #e5e7eb)" }}>
              <b style={{ fontSize: 12, color: "#2563eb", display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                <BookOpen size={14} /> Recommendations
              </b>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.6 }}>
                {analysis.recommendations.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
          </div>

          {/* Section-wise Feedback */}
          {analysis.sectionFeedback && (
            <div style={{ padding: 16, borderRadius: 12, border: "1px solid var(--border-color, #e5e7eb)" }}>
              <b style={{ fontSize: 12, display: "block", marginBottom: 10 }}>SECTION-WISE FEEDBACK</b>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, fontSize: 12 }}>
                {Object.entries(analysis.sectionFeedback).map(([sec, msg]) =>
                  msg ? (
                    <div key={sec} style={{ padding: 10, borderRadius: 8, background: "var(--panel-bg)" }}>
                      <b style={{ textTransform: "capitalize", display: "block", marginBottom: 4 }}>{sec}</b>
                      <span style={{ color: "var(--color-muted, #71717a)" }}>{msg}</span>
                    </div>
                  ) : null
                )}
              </div>
            </div>
          )}

          {/* Bullet Improvements */}
          {analysis.bulletImprovements && analysis.bulletImprovements.length > 0 && (
            <div style={{ padding: 16, borderRadius: 12, border: "1px solid var(--border-color, #e5e7eb)" }}>
              <b style={{ fontSize: 12, display: "block", marginBottom: 10 }}>ACTIONABLE BULLET IMPROVEMENTS</b>
              <div style={{ display: "grid", gap: 10, fontSize: 12 }}>
                {analysis.bulletImprovements.map((b, i) => (
                  <div key={i} style={{ padding: 10, borderRadius: 8, background: "var(--panel-bg)" }}>
                    <div style={{ color: "#dc2626", marginBottom: 4 }}><b>Original:</b> {b.original}</div>
                    <div style={{ color: "#3f6212", marginBottom: 4 }}><b>Improved:</b> {b.improved}</div>
                    <small style={{ color: "var(--color-muted, #71717a)" }}>{b.reason}</small>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

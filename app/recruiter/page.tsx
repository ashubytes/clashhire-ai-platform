"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import {
  Award, BriefcaseBusiness, Building2, CheckCircle2, Clock, Edit3, Eye,
  FileCheck2, Loader2, Plus, RefreshCw, Sparkles, Trash2, Users, X,
} from "lucide-react";
import { CODING_PROBLEMS } from "@/lib/coding-problems";

type Company = { id: string; name: string; slug: string; memberships?: { role: string }[] };
type Job = {
  id: string;
  title: string;
  description: string;
  location: string | null;
  jobType: string | null;
  experienceLevel: string | null;
  salaryRange: string | null;
  deadline: string | null;
  skills: string[];
  status: "DRAFT" | "PUBLISHED" | "PAUSED" | "CLOSED";
  companyId: string;
  company: { name: string };
  _count?: { applications: number };
};
type Application = {
  id: string;
  status: string;
  coverNote: string | null;
  createdAt: string;
  skillMatchPercent: number | null;
  matchedSkills: string[];
  candidateSkills: string[];
  candidate: {
    id: string;
    name: string;
    email: string;
    skills: string[];
    resumeAnalyses: { atsScore: number; matchedSkills: string[]; createdAt: string }[];
    matchResults: { score: number; isWinner: boolean; testsPassed: number; testsTotal: number }[];
    interviewSessions: { type: string; level: string; score: number | null }[];
    quizSubmissions: { score: number; totalMarks: number; percentage: number; quiz: { title: string } }[];
  };
};
type QuizQuestionDraft = {
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  marks: number;
  explanation: string;
};
type Quiz = {
  id: string;
  title: string;
  description: string;
  instructions: string | null;
  durationMinutes: number;
  status: "DRAFT" | "PUBLISHED" | "CLOSED";
  totalMarks: number;
  questions: (QuizQuestionDraft & { id: string; position: number })[];
  _count: { submissions: number };
};
type Drive = {
  id: string;
  title: string;
  roleTitle: string;
  status: string;
  codingQuestionSlugs: string[];
  behavioralQuestions: string[];
  company: { name: string };
  _count: { applications: number };
};

type RecruiterTab = "jobs" | "quizzes" | "pipeline" | "drives";

const EMPTY_QUESTION = (): QuizQuestionDraft => ({
  prompt: "",
  options: ["", "", "", ""],
  correctOptionIndex: 0,
  marks: 1,
  explanation: "",
});

export default function RecruiterPage() {
  const [tab, setTab] = useState<RecruiterTab>("jobs");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [selectedCandidateApp, setSelectedCandidateApp] = useState<Application | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // Job form & preview state
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobTitle, setJobTitle] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [jobType, setJobType] = useState("Full-time");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [salaryRange, setSalaryRange] = useState("");
  const [deadline, setDeadline] = useState("");
  const [jobSkills, setJobSkills] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [previewJob, setPreviewJob] = useState(false);

  // Quiz builder state
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDescription, setQuizDescription] = useState("");
  const [quizInstructions, setQuizInstructions] = useState("");
  const [quizDuration, setQuizDuration] = useState(30);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionDraft[]>([EMPTY_QUESTION()]);
  const [previewQuiz, setPreviewQuiz] = useState(false);
  const [quizSubmissions, setQuizSubmissions] = useState<{ id: string; score: number; totalMarks: number; percentage: number; submittedAt: string; candidate: { name: string; email: string } }[]>([]);
  const [viewingQuizTitle, setViewingQuizTitle] = useState("");

  // Recruitment drive state
  const [selectedDriveQuestions, setSelectedDriveQuestions] = useState<string[]>([]);
  const [behavioralQuestions, setBehavioralQuestions] = useState([
    "Tell us about a project you are proud of.",
    "Describe a difficult problem you solved and how you approached it.",
  ]);

  const loadCompaniesAndData = useCallback(async (targetCompanyId?: string) => {
    setError("");
    try {
      const compRes = await fetch("/api/companies");
      const compData = await compRes.json();
      if (!compRes.ok) throw new Error(compData.error || "Could not load companies.");
      const list: Company[] = compData.data.companies ?? [];
      setCompanies(list);

      const activeId = targetCompanyId || companyId || list[0]?.id || "";
      if (activeId && activeId !== companyId) setCompanyId(activeId);

      if (activeId) {
        const [jobsRes, quizzesRes, drivesRes] = await Promise.all([
          fetch(`/api/jobs?companyId=${encodeURIComponent(activeId)}`),
          fetch(`/api/quizzes?companyId=${encodeURIComponent(activeId)}`),
          fetch(`/api/drives?companyId=${encodeURIComponent(activeId)}`),
        ]);
        const [jobsJson, quizzesJson, drivesJson] = await Promise.all([
          jobsRes.json(),
          quizzesRes.json(),
          drivesRes.json(),
        ]);
        if (jobsRes.ok) {
          const loadedJobs: Job[] = jobsJson.data.jobs ?? [];
          setJobs(loadedJobs);
          if (!selectedJobId && loadedJobs[0]) setSelectedJobId(loadedJobs[0].id);
        }
        if (quizzesRes.ok) setQuizzes(quizzesJson.data.quizzes ?? []);
        if (drivesRes.ok) setDrives(drivesJson.data.drives ?? []);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load recruiter data.");
    }
  }, [companyId, selectedJobId]);

  useEffect(() => {
    void loadCompaniesAndData();
  }, []);

  useEffect(() => {
    if (!companyId) return;
    void loadCompaniesAndData(companyId);
  }, [companyId]);

  useEffect(() => {
    if (!selectedJobId) {
      setApplications([]);
      return;
    }
    fetch(`/api/applications?jobId=${encodeURIComponent(selectedJobId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setApplications(d.data.applications ?? []);
      })
      .catch(() => setApplications([]));
  }, [selectedJobId]);

  async function createCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const slug = String(form.get("slug") || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Company could not be created.");
      setCompanyId(data.data.company.id);
      setNotice("Company created.");
      event.currentTarget.reset();
      await loadCompaniesAndData(data.data.company.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Company could not be created.");
    } finally {
      setBusy(false);
    }
  }

  function resetJobForm() {
    setEditingJobId(null);
    setJobTitle("");
    setJobLocation("");
    setJobType("Full-time");
    setExperienceLevel("");
    setSalaryRange("");
    setDeadline("");
    setJobSkills("");
    setJobDescription("");
    setPreviewJob(false);
  }

  function startEditJob(job: Job) {
    setEditingJobId(job.id);
    setJobTitle(job.title);
    setJobLocation(job.location ?? "");
    setJobType(job.jobType ?? "Full-time");
    setExperienceLevel(job.experienceLevel ?? "");
    setSalaryRange(job.salaryRange ?? "");
    setDeadline(job.deadline ? job.deadline.slice(0, 10) : "");
    setJobSkills(job.skills.join(", "));
    setJobDescription(job.description);
    setTab("jobs");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submitJob(targetStatus: "DRAFT" | "PUBLISHED") {
    if (!companyId) return;
    if (jobTitle.trim().length < 3 || jobDescription.trim().length < 10) {
      setError("Job title (min 3 chars) and description (min 10 chars) are required.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const payload = {
      companyId,
      title: jobTitle.trim(),
      description: jobDescription.trim(),
      location: jobLocation.trim() || undefined,
      jobType,
      experienceLevel: experienceLevel.trim() || undefined,
      salaryRange: salaryRange.trim() || undefined,
      deadline: deadline ? new Date(`${deadline}T23:59:59Z`).toISOString() : null,
      skills: jobSkills.split(",").map((s) => s.trim()).filter(Boolean),
      status: targetStatus,
    };

    try {
      const res = await fetch(editingJobId ? `/api/jobs/${editingJobId}` : "/api/jobs", {
        method: editingJobId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save job.");
      setNotice(
        targetStatus === "PUBLISHED"
          ? "Job published and visible on the student hiring board."
          : "Job saved as draft."
      );
      resetJobForm();
      await loadCompaniesAndData(companyId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save job.");
    } finally {
      setBusy(false);
    }
  }

  async function changeJobStatus(id: string, status: "DRAFT" | "PUBLISHED" | "CLOSED") {
    setError("");
    setNotice("");
    const res = await fetch(`/api/jobs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not update job status.");
      return;
    }
    setNotice(`Job marked as ${status}.`);
    await loadCompaniesAndData(companyId);
  }

  function resetQuizForm() {
    setEditingQuizId(null);
    setQuizTitle("");
    setQuizDescription("");
    setQuizInstructions("");
    setQuizDuration(30);
    setQuizQuestions([EMPTY_QUESTION()]);
    setPreviewQuiz(false);
  }

  function startEditQuiz(quiz: Quiz) {
    setEditingQuizId(quiz.id);
    setQuizTitle(quiz.title);
    setQuizDescription(quiz.description);
    setQuizInstructions(quiz.instructions ?? "");
    setQuizDuration(quiz.durationMinutes);
    setQuizQuestions(
      quiz.questions.map((q) => ({
        prompt: q.prompt,
        options: q.options.length >= 2 ? q.options : ["", ""],
        correctOptionIndex: q.correctOptionIndex,
        marks: q.marks,
        explanation: q.explanation ?? "",
      }))
    );
    setTab("quizzes");
  }

  async function saveQuiz(targetStatus: "DRAFT" | "PUBLISHED") {
    if (!companyId) return;
    if (quizTitle.trim().length < 3 || quizDescription.trim().length < 5) {
      setError("Quiz title and description are required.");
      return;
    }
    for (let i = 0; i < quizQuestions.length; i += 1) {
      const q = quizQuestions[i];
      if (q.prompt.trim().length < 3 || q.options.some((o) => !o.trim())) {
        setError(`Question ${i + 1} must have a prompt and non-empty options.`);
        return;
      }
    }

    setBusy(true);
    setError("");
    setNotice("");
    const payload = {
      companyId,
      title: quizTitle.trim(),
      description: quizDescription.trim(),
      instructions: quizInstructions.trim() || undefined,
      durationMinutes: Number(quizDuration) || 30,
      status: targetStatus,
      questions: quizQuestions.map((q) => ({
        prompt: q.prompt.trim(),
        options: q.options.map((o) => o.trim()),
        correctOptionIndex: q.correctOptionIndex,
        marks: Number(q.marks) || 1,
        explanation: q.explanation.trim() || undefined,
      })),
    };

    try {
      const res = await fetch(editingQuizId ? `/api/quizzes/${editingQuizId}` : "/api/quizzes", {
        method: editingQuizId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save quiz.");
      setNotice(
        targetStatus === "PUBLISHED"
          ? "Quiz published! Students can now take it on the Hiring Board."
          : "Quiz saved as draft."
      );
      resetQuizForm();
      await loadCompaniesAndData(companyId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save quiz.");
    } finally {
      setBusy(false);
    }
  }

  async function viewQuizResults(quiz: Quiz) {
    const res = await fetch(`/api/quizzes/${quiz.id}`);
    const data = await res.json();
    if (res.ok) {
      setViewingQuizTitle(quiz.title);
      setQuizSubmissions(data.data.quiz.submissions ?? []);
    }
  }

  async function toggleQuizStatus(id: string, status: "DRAFT" | "PUBLISHED" | "CLOSED") {
    const res = await fetch(`/api/quizzes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setNotice(`Quiz marked as ${status}.`);
      await loadCompaniesAndData(companyId);
    }
  }

  async function updateApplicationStatus(id: string, status: string) {
    const res = await fetch(`/api/applications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setApplications((items) => items.map((a) => (a.id === id ? { ...a, status } : a)));
      setNotice("Candidate status updated.");
    }
  }

  async function createDrive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const res = await fetch("/api/drives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          title: form.get("driveTitle"),
          roleTitle: form.get("roleTitle"),
          description: form.get("driveDescription"),
          location: form.get("driveLocation"),
          status: form.get("driveStatus"),
          codingQuestionSlugs: selectedDriveQuestions,
          accessKey: form.get("driveAccessKey"),
          behavioralQuestions: behavioralQuestions.map((q) => q.trim()).filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Drive could not be created.");
      setNotice("Recruitment drive created.");
      setSelectedDriveQuestions([]);
      event.currentTarget.reset();
      await loadCompaniesAndData(companyId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create drive.");
    } finally {
      setBusy(false);
    }
  }

  const publishedCount = jobs.filter((j) => j.status === "PUBLISHED").length;
  const draftCount = jobs.filter((j) => j.status === "DRAFT").length;
  const totalApplicants = jobs.reduce((sum, j) => sum + (j._count?.applications ?? 0), 0);
  const publishedQuizzesCount = quizzes.filter((q) => q.status === "PUBLISHED").length;

  return (
    <AppShell title="Recruiter Portal" subtitle="Manage jobs, technical quizzes, and candidate pipelines.">
      <main className="workspace-page" style={{ maxWidth: 1220, margin: "0 auto", padding: "24px" }}>
        {/* Header & Company Selector */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
          <div>
            <span className="panel-kicker">RECRUITER WORKSPACE</span>
            <h1 style={{ margin: "4px 0", fontSize: "1.75rem" }}>Hiring Command Center</h1>
            <p style={{ margin: 0, fontSize: 13, color: "var(--color-muted, #71717a)" }}>
              Create roles, build scored assessments, and evaluate real candidate evidence.
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {companies.length > 0 && (
              <select
                aria-label="Select company"
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
                className="text-input"
                style={{ minWidth: 200 }}
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            )}
            <button className="button button-outline" onClick={() => loadCompaniesAndData(companyId)}>
              <RefreshCw size={15} /> Refresh
            </button>
          </div>
        </div>

        {error && <div role="alert" className="inline-notice" style={{ marginBottom: 14, color: "#b91c1c", borderColor: "#fca5a5", background: "#fef2f2" }}>{error}</div>}
        {notice && <div role="status" className="inline-notice" style={{ marginBottom: 14 }}>{notice}</div>}

        {/* Onboarding if no company */}
        {!companies.length ? (
          <section className="panel-card" style={{ padding: 28 }}>
            <h2 style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 0 }}><Building2 size={20} /> Create Your Company Profile</h2>
            <p style={{ fontSize: 13, color: "var(--color-muted, #71717a)" }}>Set up your company workspace to publish jobs and quizzes.</p>
            <form onSubmit={createCompany} className="form-grid">
              <label>Company name<input name="name" minLength={2} required placeholder="Acme Engineering" /></label>
              <label>Company slug<input name="slug" pattern="[a-zA-Z0-9-]+" required placeholder="acme-engineering" /></label>
              <button className="button button-dark" disabled={busy}><Plus size={15} /> Create company</button>
            </form>
          </section>
        ) : (
          <>
            {/* Real KPI Summary */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 22 }}>
              <div className="panel-card" style={{ padding: 18 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--color-muted)" }}>PUBLISHED JOBS</div>
                <div style={{ fontSize: "1.9rem", fontWeight: 800, color: "#80c946", marginTop: 4 }}>{publishedCount}</div>
              </div>
              <div className="panel-card" style={{ padding: 18 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--color-muted)" }}>DRAFT JOBS</div>
                <div style={{ fontSize: "1.9rem", fontWeight: 800, marginTop: 4 }}>{draftCount}</div>
              </div>
              <div className="panel-card" style={{ padding: 18 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--color-muted)" }}>APPLICATIONS RECEIVED</div>
                <div style={{ fontSize: "1.9rem", fontWeight: 800, marginTop: 4 }}>{totalApplicants}</div>
              </div>
              <div className="panel-card" style={{ padding: 18 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--color-muted)" }}>PUBLISHED QUIZZES</div>
                <div style={{ fontSize: "1.9rem", fontWeight: 800, marginTop: 4 }}>{publishedQuizzesCount}</div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap", borderBottom: "1px solid var(--border-color, #e5e7eb)", paddingBottom: 12 }}>
              {([
                { id: "jobs", label: "Jobs & Publishing", icon: BriefcaseBusiness },
                { id: "quizzes", label: "Quiz Builder", icon: FileCheck2 },
                { id: "pipeline", label: "Candidates & Skill Graph", icon: Users },
                { id: "drives", label: "Recruitment Drives", icon: Award },
              ] as const).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`button ${active ? "button-dark" : "button-outline"} button-small`}
                    style={{ gap: 6 }}
                  >
                    <Icon size={14} /> {item.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: JOBS & PUBLISHING */}
            {tab === "jobs" && (
              <div style={{ display: "grid", gap: 20 }}>
                <section className="panel-card" style={{ padding: 24 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <h2 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                      <BriefcaseBusiness size={18} /> {editingJobId ? "Edit Job Opening" : "Create Job Opening"}
                    </h2>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" className="button button-outline button-small" onClick={() => setPreviewJob((v) => !v)}>
                        <Eye size={14} /> {previewJob ? "Hide Preview" : "Preview"}
                      </button>
                      {editingJobId && (
                        <button type="button" className="button button-outline button-small" onClick={resetJobForm}>
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="form-grid">
                    <label>Job title *<input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Full Stack Software Engineer" /></label>
                    <label>Job type
                      <select value={jobType} onChange={(e) => setJobType(e.target.value)}>
                        <option value="Full-time">Full-time</option>
                        <option value="Internship">Internship</option>
                        <option value="Part-time">Part-time</option>
                        <option value="Contract">Contract</option>
                      </select>
                    </label>
                    <label>Location / Remote<input value={jobLocation} onChange={(e) => setJobLocation(e.target.value)} placeholder="Remote / Bengaluru / Hybrid" /></label>
                    <label>Experience level<input value={experienceLevel} onChange={(e) => setExperienceLevel(e.target.value)} placeholder="e.g. 0-2 years / New Grad" /></label>
                    <label>Salary range (optional)<input value={salaryRange} onChange={(e) => setSalaryRange(e.target.value)} placeholder="e.g. ₹12–18 LPA" /></label>
                    <label>Application deadline<input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></label>
                    <label className="form-wide">Required skills (comma-separated)<input value={jobSkills} onChange={(e) => setJobSkills(e.target.value)} placeholder="TypeScript, React, PostgreSQL, Data Structures" /></label>
                    <label className="form-wide">Job description *<textarea rows={4} value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} placeholder="Describe responsibilities, qualifications, and team impact..." /></label>
                  </div>

                  {previewJob && (
                    <div style={{ marginTop: 16, padding: 16, borderRadius: 10, border: "1px dashed #80c946", background: "rgba(128,201,70,0.06)" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#4d7c0f", marginBottom: 6 }}>JOB PREVIEW</div>
                      <h3 style={{ margin: "0 0 6px" }}>{jobTitle || "Untitled Role"}</h3>
                      <div style={{ fontSize: 12, color: "var(--color-muted)", marginBottom: 8 }}>
                        {[jobType, jobLocation || "Location TBD", experienceLevel, salaryRange].filter(Boolean).join(" · ")}
                      </div>
                      <p style={{ fontSize: 13, whiteSpace: "pre-wrap", margin: "0 0 10px" }}>{jobDescription || "No description yet."}</p>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {jobSkills.split(",").map((s) => s.trim()).filter(Boolean).map((s) => (
                          <span key={s} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 999, background: "var(--panel-bg)", border: "1px solid var(--border-color)" }}>{s}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
                    <button type="button" className="button button-outline" disabled={busy} onClick={() => submitJob("DRAFT")}>
                      Save as Draft
                    </button>
                    <button type="button" className="button button-lime" disabled={busy} onClick={() => submitJob("PUBLISHED")}>
                      {busy ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                      {editingJobId ? "Update & Publish" : "Publish Job"}
                    </button>
                  </div>
                </section>

                <section className="panel-card" style={{ padding: 24 }}>
                  <h2 style={{ marginTop: 0 }}>Your Job Postings ({jobs.length})</h2>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Role</th>
                          <th>Type & Location</th>
                          <th>Status</th>
                          <th>Applicants</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {jobs.map((job) => (
                          <tr key={job.id}>
                            <td>
                              <b>{job.title}</b>
                              <small style={{ display: "block", color: "var(--color-muted)" }}>{job.skills.slice(0, 4).join(" · ")}</small>
                            </td>
                            <td>{[job.jobType, job.location].filter(Boolean).join(" · ") || "—"}</td>
                            <td>
                              <span style={{
                                fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999,
                                background: job.status === "PUBLISHED" ? "rgba(128,201,70,0.15)" : job.status === "CLOSED" ? "rgba(239,68,68,0.12)" : "rgba(113,113,122,0.15)",
                                color: job.status === "PUBLISHED" ? "#3f6212" : job.status === "CLOSED" ? "#b91c1c" : "#52525b",
                              }}>
                                {job.status}
                              </span>
                            </td>
                            <td>{job._count?.applications ?? 0}</td>
                            <td>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <button className="button button-outline button-small" onClick={() => startEditJob(job)}>
                                  <Edit3 size={12} /> Edit
                                </button>
                                {job.status !== "PUBLISHED" && (
                                  <button className="button button-lime button-small" onClick={() => changeJobStatus(job.id, "PUBLISHED")}>
                                    Publish
                                  </button>
                                )}
                                {job.status === "PUBLISHED" && (
                                  <button className="button button-outline button-small" onClick={() => changeJobStatus(job.id, "CLOSED")}>
                                    Close
                                  </button>
                                )}
                                <button className="button button-outline button-small" onClick={() => { setSelectedJobId(job.id); setTab("pipeline"); }}>
                                  Applicants
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {jobs.length === 0 && (
                          <tr><td colSpan={5} style={{ textAlign: "center", padding: 24, color: "var(--color-muted)" }}>No jobs created yet. Create your first role above.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* TAB 2: QUIZ BUILDER */}
            {tab === "quizzes" && (
              <div style={{ display: "grid", gap: 20 }}>
                <section className="panel-card" style={{ padding: 24 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                    <h2 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                      <FileCheck2 size={18} /> {editingQuizId ? "Edit Assessment Quiz" : "Create Assessment Quiz"}
                    </h2>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="button" className="button button-outline button-small" onClick={() => setPreviewQuiz((v) => !v)}>
                        <Eye size={14} /> {previewQuiz ? "Hide Preview" : "Preview Quiz"}
                      </button>
                      {editingQuizId && (
                        <button type="button" className="button button-outline button-small" onClick={resetQuizForm}>
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="form-grid" style={{ marginBottom: 18 }}>
                    <label>Quiz title *<input value={quizTitle} onChange={(e) => setQuizTitle(e.target.value)} placeholder="e.g. Backend Engineering Fundamentals" /></label>
                    <label>Duration (minutes) *<input type="number" min={5} max={180} value={quizDuration} onChange={(e) => setQuizDuration(Number(e.target.value))} /></label>
                    <label className="form-wide">Description *<textarea rows={2} value={quizDescription} onChange={(e) => setQuizDescription(e.target.value)} placeholder="Topics covered and target role..." /></label>
                    <label className="form-wide">Instructions (optional)<textarea rows={2} value={quizInstructions} onChange={(e) => setQuizInstructions(e.target.value)} placeholder="Rules, negative marking policy, or time guidance..." /></label>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <b>Questions ({quizQuestions.length}) · Total Marks: {quizQuestions.reduce((s, q) => s + (Number(q.marks) || 1), 0)}</b>
                    <button type="button" className="button button-outline button-small" onClick={() => setQuizQuestions((qs) => [...qs, EMPTY_QUESTION()])}>
                      <Plus size={14} /> Add Question
                    </button>
                  </div>

                  <div style={{ display: "grid", gap: 14 }}>
                    {quizQuestions.map((q, qIdx) => (
                      <div key={qIdx} style={{ padding: 16, borderRadius: 10, border: "1px solid var(--border-color, #e5e7eb)", background: "var(--panel-bg)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                          <b>Question {qIdx + 1}</b>
                          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                              Marks:
                              <input type="number" min={1} max={100} value={q.marks} onChange={(e) => setQuizQuestions((qs) => qs.map((item, idx) => idx === qIdx ? { ...item, marks: Number(e.target.value) } : item))} style={{ width: 60 }} />
                            </label>
                            {quizQuestions.length > 1 && (
                              <button type="button" className="button button-outline button-small" onClick={() => setQuizQuestions((qs) => qs.filter((_, idx) => idx !== qIdx))}>
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>

                        <input
                          value={q.prompt}
                          onChange={(e) => setQuizQuestions((qs) => qs.map((item, idx) => idx === qIdx ? { ...item, prompt: e.target.value } : item))}
                          placeholder="Enter multiple-choice question prompt..."
                          className="text-input"
                          style={{ width: "100%", marginBottom: 10 }}
                        />

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
                          {q.options.map((opt, oIdx) => (
                            <div key={oIdx} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              <input
                                type="radio"
                                name={`correct-${qIdx}`}
                                checked={q.correctOptionIndex === oIdx}
                                onChange={() => setQuizQuestions((qs) => qs.map((item, idx) => idx === qIdx ? { ...item, correctOptionIndex: oIdx } : item))}
                                title="Mark as correct answer"
                              />
                              <input
                                value={opt}
                                onChange={(e) => setQuizQuestions((qs) => qs.map((item, idx) => idx === qIdx ? { ...item, options: item.options.map((o, i) => i === oIdx ? e.target.value : o) } : item))}
                                placeholder={`Option ${oIdx + 1}`}
                                className="text-input"
                                style={{ flex: 1 }}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {previewQuiz && (
                    <div style={{ marginTop: 16, padding: 16, borderRadius: 10, border: "1px dashed #80c946", background: "rgba(128,201,70,0.06)" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "#4d7c0f" }}>QUIZ PREVIEW</div>
                      <h3 style={{ margin: "4px 0" }}>{quizTitle || "Untitled Quiz"}</h3>
                      <p style={{ fontSize: 12, color: "var(--color-muted)" }}><Clock size={12} style={{ display: "inline" }} /> {quizDuration} mins · {quizQuestions.length} questions</p>
                      {quizQuestions.map((q, i) => (
                        <div key={i} style={{ marginTop: 10, fontSize: 13 }}>
                          <b>{i + 1}. {q.prompt || "(Empty prompt)"} ({q.marks} mk)</b>
                          <ul style={{ margin: "4px 0", paddingLeft: 18 }}>
                            {q.options.map((o, oi) => <li key={oi}>{o || "(Empty option)"} {oi === q.correctOptionIndex ? "✓" : ""}</li>)}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
                    <button type="button" className="button button-outline" disabled={busy} onClick={() => saveQuiz("DRAFT")}>
                      Save as Draft
                    </button>
                    <button type="button" className="button button-lime" disabled={busy} onClick={() => saveQuiz("PUBLISHED")}>
                      {busy ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                      {editingQuizId ? "Update & Publish Quiz" : "Publish Quiz"}
                    </button>
                  </div>
                </section>

                <section className="panel-card" style={{ padding: 24 }}>
                  <h2 style={{ marginTop: 0 }}>Your Quizzes ({quizzes.length})</h2>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr><th>Title</th><th>Duration</th><th>Questions</th><th>Status</th><th>Submissions</th><th>Actions</th></tr>
                      </thead>
                      <tbody>
                        {quizzes.map((q) => (
                          <tr key={q.id}>
                            <td><b>{q.title}</b><small style={{ display: "block", color: "var(--color-muted)" }}>{q.totalMarks} total marks</small></td>
                            <td>{q.durationMinutes} min</td>
                            <td>{q.questions.length}</td>
                            <td>{q.status}</td>
                            <td>{q._count?.submissions ?? 0}</td>
                            <td>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <button className="button button-outline button-small" onClick={() => startEditQuiz(q)}>Edit</button>
                                {q.status !== "PUBLISHED" && <button className="button button-lime button-small" onClick={() => toggleQuizStatus(q.id, "PUBLISHED")}>Publish</button>}
                                {q.status === "PUBLISHED" && <button className="button button-outline button-small" onClick={() => toggleQuizStatus(q.id, "CLOSED")}>Close</button>}
                                <button className="button button-outline button-small" onClick={() => viewQuizResults(q)}>Results</button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {quizzes.length === 0 && (
                          <tr><td colSpan={6} style={{ textAlign: "center", padding: 24, color: "var(--color-muted)" }}>No quizzes created yet. Build your first assessment above.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {viewingQuizTitle && (
                    <div style={{ marginTop: 18, padding: 16, borderRadius: 10, border: "1px solid var(--border-color)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <b>Submissions for {viewingQuizTitle}</b>
                        <button className="button button-outline button-small" onClick={() => setViewingQuizTitle("")}><X size={13} /></button>
                      </div>
                      {quizSubmissions.length === 0 ? (
                        <p style={{ fontSize: 12, color: "var(--color-muted)", margin: 0 }}>No candidate submissions yet.</p>
                      ) : (
                        <div style={{ display: "grid", gap: 8, fontSize: 12 }}>
                          {quizSubmissions.map((s) => (
                            <div key={s.id} style={{ display: "flex", justifyContent: "space-between", padding: 8, borderRadius: 6, background: "var(--panel-bg)" }}>
                              <span><b>{s.candidate.name}</b> ({s.candidate.email})</span>
                              <span><b>{s.score}/{s.totalMarks}</b> ({s.percentage}%)</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 3: CANDIDATES & REAL SKILL GRAPH */}
            {tab === "pipeline" && (
              <section className="panel-card" style={{ padding: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
                  <h2 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}><Users size={18} /> Candidate Applications</h2>
                  <select aria-label="Choose job" value={selectedJobId} onChange={(e) => { setSelectedJobId(e.target.value); setSelectedCandidateApp(null); }}>
                    {jobs.map((job) => <option key={job.id} value={job.id}>{job.title} ({job._count?.applications ?? 0})</option>)}
                  </select>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr><th>Candidate</th><th>Applied</th><th>Skill Match</th><th>Latest ATS</th><th>Status</th><th>Evidence</th></tr>
                    </thead>
                    <tbody>
                      {applications.map((a) => (
                        <tr key={a.id}>
                          <td><b>{a.candidate.name}</b><small style={{ display: "block", color: "var(--color-muted)" }}>{a.candidate.email}</small></td>
                          <td>{new Date(a.createdAt).toLocaleDateString()}</td>
                          <td>{a.skillMatchPercent !== null ? `${a.skillMatchPercent}% (${a.matchedSkills.length} matched)` : "No job skills listed"}</td>
                          <td>{a.candidate.resumeAnalyses[0] ? `${a.candidate.resumeAnalyses[0].atsScore}/100` : "—"}</td>
                          <td>
                            <select value={a.status} onChange={(e) => updateApplicationStatus(a.id, e.target.value)}>
                              {["APPLIED", "SCREENING", "ASSESSMENT", "INTERVIEW", "OFFER", "REJECTED", "WITHDRAWN"].map((s) => <option key={s}>{s}</option>)}
                            </select>
                          </td>
                          <td>
                            <button className="button button-outline button-small" onClick={() => setSelectedCandidateApp(selectedCandidateApp?.id === a.id ? null : a)}>
                              <Sparkles size={12} /> {selectedCandidateApp?.id === a.id ? "Close" : "View Evidence"}
                            </button>
                          </td>
                        </tr>
                      ))}
                      {applications.length === 0 && (
                        <tr><td colSpan={6} style={{ textAlign: "center", padding: 24, color: "var(--color-muted)" }}>No applications received for this role yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {selectedCandidateApp && (
                  <div style={{ marginTop: 20, padding: 20, borderRadius: 12, border: "1.5px solid #80c946", background: "var(--panel-bg)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <h3 style={{ margin: 0 }}>{selectedCandidateApp.candidate.name} — Verified Assessment Evidence</h3>
                      <button className="button button-outline button-small" onClick={() => setSelectedCandidateApp(null)}><X size={13} /></button>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, fontSize: 12 }}>
                      <div style={{ padding: 12, borderRadius: 8, background: "var(--card-bg, #fff)", border: "1px solid var(--border-color)" }}>
                        <b>Skills ({selectedCandidateApp.candidateSkills.length})</b>
                        <p style={{ margin: "6px 0 0", color: "var(--color-muted)" }}>
                          {selectedCandidateApp.candidateSkills.length ? selectedCandidateApp.candidateSkills.join(", ") : "No skills recorded."}
                        </p>
                      </div>
                      <div style={{ padding: 12, borderRadius: 8, background: "var(--card-bg, #fff)", border: "1px solid var(--border-color)" }}>
                        <b>Coding Clashes ({selectedCandidateApp.candidate.matchResults.length})</b>
                        <p style={{ margin: "6px 0 0", color: "var(--color-muted)" }}>
                          {selectedCandidateApp.candidate.matchResults.length
                            ? selectedCandidateApp.candidate.matchResults.map((m) => `${m.score}/100 (${m.testsPassed}/${m.testsTotal})`).join(" · ")
                            : "No clash submissions yet."}
                        </p>
                      </div>
                      <div style={{ padding: 12, borderRadius: 8, background: "var(--card-bg, #fff)", border: "1px solid var(--border-color)" }}>
                        <b>Quizzes ({selectedCandidateApp.candidate.quizSubmissions.length})</b>
                        <p style={{ margin: "6px 0 0", color: "var(--color-muted)" }}>
                          {selectedCandidateApp.candidate.quizSubmissions.length
                            ? selectedCandidateApp.candidate.quizSubmissions.map((q) => `${q.quiz.title}: ${q.percentage}%`).join(" · ")
                            : "No quiz submissions yet."}
                        </p>
                      </div>
                      <div style={{ padding: 12, borderRadius: 8, background: "var(--card-bg, #fff)", border: "1px solid var(--border-color)" }}>
                        <b>AI Interviews ({selectedCandidateApp.candidate.interviewSessions.length})</b>
                        <p style={{ margin: "6px 0 0", color: "var(--color-muted)" }}>
                          {selectedCandidateApp.candidate.interviewSessions.length
                            ? selectedCandidateApp.candidate.interviewSessions.map((iv) => `${iv.type}: ${iv.score ?? "—"}/100`).join(" · ")
                            : "No completed interviews yet."}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: RECRUITMENT DRIVES */}
            {tab === "drives" && (
              <div style={{ display: "grid", gap: 20 }}>
                <section className="panel-card" style={{ padding: 24 }}>
                  <h2 style={{ marginTop: 0 }}>Create Proctored Recruitment Drive</h2>
                  <form onSubmit={createDrive} className="form-grid">
                    <label>Drive title<input name="driveTitle" minLength={3} required placeholder="Campus Hiring 2026" /></label>
                    <label>Role title<input name="roleTitle" minLength={2} required placeholder="Software Engineer" /></label>
                    <label>Location<input name="driveLocation" placeholder="Remote / Campus" /></label>
                    <label>Access key<input name="driveAccessKey" minLength={6} required placeholder="Min 6 chars" /></label>
                    <label>Status<select name="driveStatus"><option value="DRAFT">Draft</option><option value="OPEN">Open</option></select></label>
                    <label className="form-wide">Description<textarea name="driveDescription" minLength={10} required rows={3} /></label>
                    <div className="form-wide">
                      <span style={{ fontSize: 12, fontWeight: 600, display: "block", marginBottom: 6 }}>Coding Questions ({selectedDriveQuestions.length} selected)</span>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {CODING_PROBLEMS.slice(0, 12).map((p) => {
                          const active = selectedDriveQuestions.includes(p.slug);
                          return (
                            <button
                              key={p.slug}
                              type="button"
                              className={`button ${active ? "button-dark" : "button-outline"} button-small`}
                              onClick={() => setSelectedDriveQuestions((prev) => active ? prev.filter((s) => s !== p.slug) : [...prev, p.slug])}
                            >
                              {p.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <button className="button button-lime" disabled={busy}><Plus size={14} /> Create Drive</button>
                  </form>
                </section>

                <section className="panel-card" style={{ padding: 24 }}>
                  <h2 style={{ marginTop: 0 }}>Recruitment Drives ({drives.length})</h2>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Drive</th><th>Role</th><th>Status</th><th>Applicants</th></tr></thead>
                      <tbody>
                        {drives.map((d) => (
                          <tr key={d.id}><td><b>{d.title}</b></td><td>{d.roleTitle}</td><td>{d.status}</td><td>{d._count?.applications ?? 0}</td></tr>
                        ))}
                        {drives.length === 0 && <tr><td colSpan={4} style={{ textAlign: "center", padding: 20, color: "var(--color-muted)" }}>No recruitment drives yet.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </AppShell>
  );
}

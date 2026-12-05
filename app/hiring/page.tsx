"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import {
  ArrowUpRight, BriefcaseBusiness, Building2, Check, Clock, FileCheck2,
  MapPin, Search, Users, Loader2,
} from "lucide-react";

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
  status: string;
  publishedAt: string | null;
  company: { id: string; name: string; slug: string };
  _count: { applications: number };
};

type Drive = {
  id: string;
  title: string;
  roleTitle: string;
  description: string;
  location: string | null;
  codingQuestionSlugs: string[];
  behavioralQuestions: string[];
  company: { name: string };
  _count: { applications: number };
};

type PublicQuiz = {
  id: string;
  title: string;
  description: string;
  instructions: string | null;
  durationMinutes: number;
  totalMarks: number;
  company: { id: string; name: string };
  questions: { id: string; position: number; prompt: string; options: string[]; marks: number }[];
  submissions?: { id: string; score: number; totalMarks: number; percentage: number; submittedAt: string }[];
};

export default function HiringPage() {
  const [query, setQuery] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [quizzes, setQuizzes] = useState<PublicQuiz[]>([]);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number[]>>({});
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [applied, setApplied] = useState<Record<string, "loading" | "done" | "error">>({});
  const [notice, setNotice] = useState("");
  const [drives, setDrives] = useState<Drive[]>([]);
  const [driveAnswers, setDriveAnswers] = useState<Record<string, string[]>>({});
  const [driveApplied, setDriveApplied] = useState<Record<string, boolean>>({});
  const [driveKeys, setDriveKeys] = useState<Record<string, string>>({});
  const [cameraReady, setCameraReady] = useState<Record<string, boolean>>({});
  const [activeProctorDrive, setActiveProctorDrive] = useState("");
  const [proctorEvents, setProctorEvents] = useState<Record<string, string[]>>({});
  const cameraStream = useRef<MediaStream | null>(null);
  const cameraPreview = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (cameraPreview.current && cameraStream.current) cameraPreview.current.srcObject = cameraStream.current;
  }, [activeProctorDrive]);
  useEffect(() => () => cameraStream.current?.getTracks().forEach((track) => track.stop()), []);

  useEffect(() => {
    if (!activeProctorDrive) return;
    const record = (event: string) => setProctorEvents((items) => ({ ...items, [activeProctorDrive]: [...(items[activeProctorDrive] ?? []), `${event} · ${new Date().toISOString()}`].slice(-200) }));
    const visibility = () => { if (document.hidden) record("tab-hidden"); };
    const blur = () => record("window-unfocused");
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", blur);
    return () => { document.removeEventListener("visibilitychange", visibility); window.removeEventListener("blur", blur); };
  }, [activeProctorDrive]);

  const fetchJobs = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/jobs?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data?.data?.jobs)) {
        setJobs(data.data.jobs);
      } else {
        setJobs([]);
      }
    } catch {
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchQuizzes = useCallback(async () => {
    try {
      const res = await fetch("/api/quizzes");
      const data = await res.json();
      if (res.ok && Array.isArray(data?.data?.quizzes)) {
        setQuizzes(data.data.quizzes);
      }
    } catch {
      setQuizzes([]);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void fetchJobs(query), 250);
    return () => clearTimeout(t);
  }, [query, fetchJobs]);

  useEffect(() => {
    void fetchQuizzes();
    fetch("/api/drives").then((res) => res.json()).then((data) => { if (data.success) setDrives(data.data.drives); }).catch(() => setDrives([]));
  }, [fetchQuizzes]);

  async function applyToJob(jobId: string) {
    setApplied((prev) => ({ ...prev, [jobId]: "loading" }));
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      const data = await res.json();
      if (res.ok) {
        setApplied((prev) => ({ ...prev, [jobId]: "done" }));
        setNotice("Application submitted! We'll update you on your status.");
      } else if (res.status === 401) {
        setNotice("Please sign in as a student to apply for jobs.");
        setApplied((prev) => ({ ...prev, [jobId]: "error" }));
      } else {
        setNotice(data.error ?? "Failed to apply. Please try again.");
        setApplied((prev) => ({ ...prev, [jobId]: "error" }));
      }
    } catch {
      setApplied((prev) => ({ ...prev, [jobId]: "error" }));
      setNotice("Network error. Please try again.");
    }
  }

  async function submitQuiz(quiz: PublicQuiz) {
    const answers = quizAnswers[quiz.id] ?? quiz.questions.map(() => -1);
    if (answers.some((a) => a < 0)) {
      setNotice("Please answer all quiz questions before submitting.");
      return;
    }
    setQuizSubmitting(true);
    setNotice("");
    try {
      const res = await fetch(`/api/quizzes/${quiz.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (res.ok) {
        const sub = data.data.submission;
        setNotice(`Quiz submitted! Score: ${sub.score}/${sub.totalMarks} (${sub.percentage}%).`);
        setActiveQuizId(null);
        await fetchQuizzes();
      } else if (res.status === 401) {
        setNotice("Please sign in as a student to submit quizzes.");
      } else {
        setNotice(data.error ?? "Could not submit quiz.");
      }
    } catch {
      setNotice("Network error while submitting quiz.");
    } finally {
      setQuizSubmitting(false);
    }
  }

  async function applyToDrive(drive: Drive) {
    const answers = driveAnswers[drive.id] ?? [];
    setNotice("");
    const res = await fetch(`/api/drives/${drive.id}/apply`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ behavioralAnswers: answers, accessKey: driveKeys[drive.id] ?? "", cameraCheckPassed: cameraReady[drive.id] === true, proctoringEvents: proctorEvents[drive.id] ?? [] }) });
    const data = await res.json();
    if (res.ok) { setDriveApplied((items) => ({ ...items, [drive.id]: true })); setNotice(`Application sent to ${drive.company.name}.`); cameraStream.current?.getTracks().forEach((track) => track.stop()); cameraStream.current = null; setActiveProctorDrive(""); }
    else if (res.status === 401) setNotice("Sign in as a student to apply to this recruitment drive.");
    else setNotice(data.error ?? "Could not apply to this drive.");
  }

  async function enableDriveCamera(driveId: string) {
    try {
      cameraStream.current?.getTracks().forEach((track) => track.stop());
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      stream.getVideoTracks().forEach((track) => { track.onended = () => { setCameraReady((items) => ({ ...items, [driveId]: false })); setActiveProctorDrive(""); }; });
      cameraStream.current = stream;
      setCameraReady((items) => ({ ...items, [driveId]: true }));
      setActiveProctorDrive(driveId);
      setNotice("Camera check passed. Camera video is not recorded or uploaded.");
    } catch {
      setNotice("Camera access is required for this proctored drive. Allow camera access in your browser and try again.");
    }
  }

  return (
    <AppShell title="Hiring board" subtitle="Explore published roles, quizzes, and recruitment drives.">
      <div className="hiring-banner">
        <div className="hiring-banner-icon"><BriefcaseBusiness size={23} /></div>
        <div>
          <span className="panel-kicker">YOUR NEXT OPPORTUNITY</span>
          <h2>Show up with skills.<br /><em>Leave with options.</em></h2>
          <p>Browse live roles and assessments published directly by hiring teams.</p>
        </div>
        <div className="hiring-banner-stat">
          <b>{jobs.length}</b>
          <span>open positions</span>
        </div>
      </div>

      {notice && (
        <div className="inline-notice" style={{ marginBottom: "1rem" }}>
          <Check size={15} /> {notice}
        </div>
      )}

      <div className="job-toolbar">
        <div className="job-search">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search roles, companies or skills..."
          />
        </div>
      </div>

      <div className="job-list-heading">
        <div>
          <span className="panel-kicker">PUBLISHED ROLES</span>
          <h3>Open opportunities <span className="count-pill">{jobs.length}</span></h3>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">
          <Loader2 size={24} className="spin" />
          <h3>Loading opportunities…</h3>
        </div>
      ) : jobs.length > 0 ? (
        <div className="job-list">
          {jobs.map((job) => (
            <article className="job-card" key={job.id}>
              <div className="company-logo purple">
                {job.company.name.split(" ").map((s) => s[0]).join("").slice(0, 2)}
              </div>
              <div className="job-main">
                <div className="job-title-line">
                  <h3>{job.title}</h3>
                  <span className="job-status"><i />Accepting applications</span>
                </div>
                <div className="job-company">
                  <b>{job.company.name}</b>
                  {job.location && <><span>·</span><span><MapPin size={13} />{job.location}</span></>}
                  {job.jobType && <><span>·</span><span>{job.jobType}</span></>}
                </div>
                <p style={{ fontSize: 13, color: "var(--color-muted, #71717a)", margin: "6px 0" }}>
                  {job.description.slice(0, 180)}{job.description.length > 180 ? "…" : ""}
                </p>
                <div className="job-tags">
                  {job.skills.map((s) => <span key={s}>{s}</span>)}
                </div>
                <div className="job-meta">
                  <span><Users size={14} />{job._count.applications} applicants</span>
                  {job.experienceLevel && <span>{job.experienceLevel}</span>}
                  {job.salaryRange && <span>{job.salaryRange}</span>}
                  {job.deadline && <span>Deadline: {new Date(job.deadline).toLocaleDateString()}</span>}
                </div>
              </div>
              <button
                onClick={() => applyToJob(job.id)}
                className={`button ${applied[job.id] === "done" ? "button-applied" : "button-dark"}`}
                disabled={applied[job.id] === "loading" || applied[job.id] === "done"}
              >
                {applied[job.id] === "loading" ? (
                  <><Loader2 size={15} className="spin" /> Applying…</>
                ) : applied[job.id] === "done" ? (
                  <><Check size={15} /> Applied</>
                ) : (
                  <>Apply now <ArrowUpRight size={15} /></>
                )}
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <BriefcaseBusiness size={24} />
          <h3>No open positions right now</h3>
          <p>Recruiters haven&apos;t published any matching jobs yet. Check back soon.</p>
        </div>
      )}

      {/* Published Quizzes Section */}
      <section className="drive-board" style={{ marginTop: 28 }}>
        <div className="job-list-heading">
          <div>
            <span className="panel-kicker">ASSESSMENTS</span>
            <h3>Published quizzes <span className="count-pill">{quizzes.length}</span></h3>
          </div>
          <small>Timed technical &amp; aptitude evaluations</small>
        </div>

        {quizzes.length === 0 ? (
          <div className="empty-state">
            <FileCheck2 size={24} />
            <h3>No published quizzes yet</h3>
            <p>Company assessments will appear here once published by recruiters.</p>
          </div>
        ) : (
          <div style={{ display: "grid", gap: 16 }}>
            {quizzes.map((quiz) => {
              const mySub = quiz.submissions?.[0];
              const isOpen = activeQuizId === quiz.id;
              const currentAnswers = quizAnswers[quiz.id] ?? quiz.questions.map(() => -1);

              return (
                <article className="drive-card" key={quiz.id}>
                  <div className="drive-card-heading">
                    <div>
                      <span className="panel-kicker">{quiz.company.name}</span>
                      <h3>{quiz.title}</h3>
                      <small style={{ color: "var(--color-muted)" }}>
                        <Clock size={12} style={{ display: "inline", marginRight: 4 }} />
                        {quiz.durationMinutes} min · {quiz.questions.length} questions · {quiz.totalMarks} marks
                      </small>
                    </div>
                    {mySub ? (
                      <span className="job-status"><i />Completed: {mySub.score}/{mySub.totalMarks} ({mySub.percentage}%)</span>
                    ) : (
                      <button
                        type="button"
                        className="button button-dark button-small"
                        onClick={() => setActiveQuizId(isOpen ? null : quiz.id)}
                      >
                        {isOpen ? "Close Quiz" : "Start Quiz"}
                      </button>
                    )}
                  </div>
                  <p>{quiz.description}</p>

                  {isOpen && !mySub && (
                    <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--border-color, #e5e7eb)", display: "grid", gap: 14 }}>
                      {quiz.instructions && (
                        <div style={{ fontSize: 12, padding: 10, borderRadius: 8, background: "var(--panel-bg)" }}>
                          <b>Instructions:</b> {quiz.instructions}
                        </div>
                      )}
                      {quiz.questions.map((q, qIdx) => (
                        <div key={q.id} style={{ padding: 12, borderRadius: 8, border: "1px solid var(--border-color, #e5e7eb)" }}>
                          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                            {qIdx + 1}. {q.prompt} <small style={{ color: "var(--color-muted)" }}>({q.marks} mk)</small>
                          </div>
                          <div style={{ display: "grid", gap: 6 }}>
                            {q.options.map((opt, oIdx) => (
                              <label key={oIdx} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
                                <input
                                  type="radio"
                                  name={`quiz-${quiz.id}-q-${qIdx}`}
                                  checked={currentAnswers[qIdx] === oIdx}
                                  onChange={() => {
                                    const next = [...currentAnswers];
                                    next[qIdx] = oIdx;
                                    setQuizAnswers((prev) => ({ ...prev, [quiz.id]: next }));
                                  }}
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="button button-lime"
                        disabled={quizSubmitting}
                        onClick={() => submitQuiz(quiz)}
                      >
                        {quizSubmitting ? <Loader2 size={14} className="spin" /> : <Check size={14} />}
                        Submit Quiz Answers
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="drive-board">
        <div className="job-list-heading"><div><span className="panel-kicker">HIRING EVENTS</span><h3>Recruitment drives <span className="count-pill">{drives.length}</span></h3></div><small>Question-led company hiring</small></div>
        {!drives.length ? <div className="empty-state"><Building2 size={24}/><h3>No open drives yet</h3><p>Company recruitment campaigns will appear here.</p></div> : drives.map((drive) => (
          <article className="drive-card" key={drive.id}>
            <div className="drive-card-heading"><div><span className="panel-kicker">{drive.company.name}</span><h3>{drive.title}</h3><b>{drive.roleTitle}</b></div><span className="job-status"><i/>Open</span></div>
            <p>{drive.description}</p>
            {drive.location && <small><MapPin size={13}/> {drive.location}</small>}
            <div className="drive-challenges"><b>Prepare with these coding questions</b><div>{drive.codingQuestionSlugs.map((slug) => <Link href={`/practice?problem=${encodeURIComponent(slug)}`} key={slug}>{slug.replaceAll("-", " ")} ↗</Link>)}{!drive.codingQuestionSlugs.length && <span>No coding round attached</span>}</div></div>
            <label className="drive-answer">Company access key<input type="password" autoComplete="off" value={driveKeys[drive.id] ?? ""} onChange={(event) => setDriveKeys((items) => ({ ...items, [drive.id]: event.target.value }))} placeholder="Enter the key shared by the company" /></label>
            {drive.behavioralQuestions.map((question, index) => <label className="drive-answer" key={index}>{question}<textarea rows={3} maxLength={5000} value={driveAnswers[drive.id]?.[index] ?? ""} onChange={(event) => setDriveAnswers((items) => { const answers = [...(items[drive.id] ?? drive.behavioralQuestions.map(() => ""))]; answers[index] = event.target.value; return { ...items, [drive.id]: answers }; })} placeholder="Write a concise example…" /></label>)}
            <div className="proctor-check"><b>Proctored application check</b><p>Allow camera access and keep this page focused. Video stays in your browser and is not recorded. Tab switches and window focus changes are logged for recruiters.</p>{activeProctorDrive === drive.id && cameraReady[drive.id] ? <><video ref={cameraPreview} autoPlay muted playsInline aria-label="Live camera preview"/><span>Camera active · focus monitoring on</span></> : <button className="button button-outline" onClick={() => enableDriveCamera(drive.id)}>Enable camera check</button>}</div>
            <button className={`button ${driveApplied[drive.id] ? "button-applied" : "button-dark"}`} onClick={() => applyToDrive(drive)} disabled={driveApplied[drive.id] || !cameraReady[drive.id] || !driveKeys[drive.id]}>{driveApplied[drive.id] ? <><Check size={15}/> Applied</> : <>Apply to this drive <ArrowUpRight size={15}/></>}</button>
          </article>
        ))}
      </section>

      <div className="recruiter-cta">
        <div className="recruiter-cta-icon"><Building2 size={20} /></div>
        <div>
          <b>Hiring for your team?</b>
          <p>Bring skills-first assessments and a clearer candidate pipeline into your workflow.</p>
        </div>
        <Link href="/login/recruiter" className="text-link">Recruiter access <ArrowUpRight size={15} /></Link>
      </div>
    </AppShell>
  );
}

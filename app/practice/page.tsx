"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { CompanyLogo } from "@/components/company-logo";
import { CodeEditor } from "@/components/code-editor";
import {
  AlertTriangle, BrainCircuit, Check, CheckCircle2, Code2, Copy,
  Layers, Lightbulb, Loader2, RotateCcw, Search, Send, Swords,
} from "lucide-react";
import {
  CODING_LANGUAGES, CODING_PROBLEMS, getProblem, getProblemStarter,
  getProblemAIInterviewerGuidance, COMPANY_TRENDS, type CodingLanguage, type CompanyTrend,
} from "@/lib/coding-problems";

export default function PracticePage() {
  const [slug, setSlug] = useState(CODING_PROBLEMS[0].slug);
  const [language, setLanguage] = useState<CodingLanguage>("cpp");
  const [code, setCode] = useState("");
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState("All");
  const [companyFilter, setCompanyFilter] = useState<CompanyTrend>("All");
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [hintLevel, setHintLevel] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<"hints" | "complexity" | "edgeCases" | "followUp">("hints");
  const [submitting, setSubmitting] = useState(false);
  const [evalResult, setEvalResult] = useState<{
    executionConfigured: boolean;
    status: string;
    testsPassed: number;
    testsTotal: number;
    score: number;
    runtimeMs: number;
    compileOutput?: string;
    stderr?: string;
    analysis: {
      logicalCorrectness: string;
      algorithmSelection: string;
      timeComplexity: string;
      spaceComplexity: string;
      readability: string;
      edgeCases: string[];
      mistakes: string[];
      improvements: string[];
      optimizedApproach: string;
    } | null;
    analysisError?: string;
  } | null>(null);

  const problem = getProblem(slug);
  const guidance = useMemo(() => getProblemAIInterviewerGuidance(slug), [slug]);
  const storageKey = `clashhire-practice:${slug}:${language}`;

  const filtered = useMemo(() => CODING_PROBLEMS.filter((item) =>
    (difficulty === "All" || item.difficulty === difficulty) &&
    (companyFilter === "All" || (item.companies && item.companies.includes(companyFilter))) &&
    `${item.title} ${item.topics.join(" ")}`.toLowerCase().includes(query.toLowerCase())
  ), [difficulty, companyFilter, query]);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("problem");
    if (requested && CODING_PROBLEMS.some((item) => item.slug === requested)) setSlug(requested);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    setCode(localStorage.getItem(storageKey) ?? getProblemStarter(slug, language));
    setNotice("");
    setHintLevel(0);
  }, [ready, slug, language, storageKey]);

  function saveDraft() {
    localStorage.setItem(storageKey, code);
    setNotice("Draft saved in this browser.");
  }

  function resetDraft() {
    const starter = getProblemStarter(slug, language);
    localStorage.removeItem(storageKey);
    setCode(starter);
    setNotice("Starter code restored.");
    setHintLevel(0);
  }

  async function copyPrompt() {
    await navigator.clipboard.writeText(`${problem.title}\n\n${problem.prompt}\n\n${problem.examples}`);
    setNotice("Problem copied.");
  }

  async function submitSolution() {
    if (!code.trim()) return;
    setSubmitting(true);
    setNotice("");
    setEvalResult(null);
    try {
      const res = await fetch("/api/practice/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemSlug: slug, language, code }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(json?.error || "Submission failed. Please sign in and retry.");
        return;
      }
      setEvalResult(json.data.evaluation);
      localStorage.setItem(storageKey, code);
    } catch {
      setNotice("Network error during submission.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell title="Coding practice" subtitle="Work through a curated set of interview problems in C++, Java, or C.">
      <div className="practice-workspace">
        <aside className="practice-library panel-card">
          <div className="practice-library-head">
            <div className="panel-kicker">TECHNICAL INTERVIEW QUESTION BANK</div>
          </div>
          <div className="practice-search">
            <Search size={15}/>
            <input aria-label="Search questions" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions"/>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 8 }}>
            <select className="practice-filter" aria-label="Filter difficulty" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option>All</option>
              <option>Beginner</option>
              <option>Easy</option>
              <option>Medium</option>
              <option>Hard</option>
            </select>
            <select
              className="practice-filter"
              aria-label="Filter company trends"
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value as CompanyTrend)}
            >
              {COMPANY_TRENDS.map((comp) => (
                <option key={comp} value={comp}>
                  {comp === "All" ? "🏢 All Companies" : `🎯 ${comp}`}
                </option>
              ))}
            </select>
          </div>
          <div className="practice-problem-list">
            {filtered.map((item) => (
              <button key={item.slug} onClick={() => setSlug(item.slug)} className={slug === item.slug ? "selected" : ""}>
                <span>
                  {item.title}
                  <small style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
                    {item.companies?.slice(0, 3).map((comp) => (
                      <CompanyLogo key={comp} company={comp} size={11} />
                    ))}
                    <span>{item.topics.join(" · ")}</span>
                  </small>
                </span>
                <i className={`difficulty-${item.difficulty.toLowerCase()}`}>{item.difficulty}</i>
              </button>
            ))}
            {!filtered.length && <p className="empty-state">No matching questions.</p>}
          </div>
        </aside>

        <section className="practice-main">
          <article className="practice-prompt panel-card">
            <div className="practice-problem-heading">
              <div>
                <span className={`difficulty-badge difficulty-${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
                <h2>{problem.title}</h2>
              </div>
              <button className="button button-outline button-small" onClick={copyPrompt}>
                <Copy size={14}/> Copy prompt
              </button>
            </div>
            <div className="practice-topics">
              {problem.topics.map((topic) => <span key={topic}>{topic}</span>)}
            </div>
            {problem.companies && problem.companies.length > 0 && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0 12px", alignItems: "center" }}>
                <span style={{ fontSize: 10, color: "var(--color-muted, #71717a)", fontWeight: 700 }}>PAST HIRING TRENDS:</span>
                {problem.companies.map((comp) => (
                  <span
                    key={comp}
                    style={{
                      fontSize: 10,
                      padding: "2px 8px",
                      borderRadius: 5,
                      background: "var(--panel-bg)",
                      color: "var(--foreground)",
                      border: "1px solid var(--border-color, #e5e7eb)",
                      fontWeight: 600,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <CompanyLogo company={comp} size={13} />
                    <span>{comp}</span>
                  </span>
                ))}
              </div>
            )}
            <p>{problem.prompt}</p>
            {(problem.inputFormat || problem.outputFormat || problem.constraints) && (
              <div style={{ fontSize: 12, color: "var(--color-muted, #71717a)", display: "grid", gap: 4, marginBottom: 10 }}>
                {problem.inputFormat && <div><b>Input:</b> {problem.inputFormat}</div>}
                {problem.outputFormat && <div><b>Output:</b> {problem.outputFormat}</div>}
                {problem.constraints && <div><b>Constraints:</b> <code>{problem.constraints}</code></div>}
              </div>
            )}
            <h3>Examples</h3>
            <pre>{problem.examples}</pre>
            {problem.explanation && <p style={{ fontSize: 12, color: "var(--color-muted, #71717a)" }}><b>Explanation:</b> {problem.explanation}</p>}
          </article>

          {/* Feature B: Advanced AI Coding Interviewer */}
          <article className="panel-card" style={{ padding: "18px 22px", background: "var(--panel-bg)", border: "1px solid var(--border-color, #e5e7eb)", borderRadius: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", flexWrap: "wrap", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 6, background: "#80c946", color: "#000" }}>
                  <BrainCircuit size={17} />
                </span>
                <div>
                  <b style={{ fontSize: "14px" }}>
                    AI Coding Interviewer {companyFilter !== "All" ? `· ${companyFilter} Trend Coach` : ""}
                  </b>
                  <small style={{ display: "block", color: "var(--color-muted, #71717a)", fontSize: "11px" }}>
                    Socratic hints, approach selection & optimal complexity benchmarks
                  </small>
                </div>
              </div>
              <span style={{ fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: 4, background: "rgba(128,201,70,0.15)", color: "#80c946" }}>
                {companyFilter !== "All" ? `CALIBRATED FOR ${companyFilter.toUpperCase()}` : "INTERVIEW COACH ACTIVE"}
              </span>
            </div>

            {/* AI Assistant Tabs */}
            <div style={{ display: "flex", gap: "6px", marginBottom: "14px", borderBottom: "1px solid var(--border-color, #e5e7eb)", paddingBottom: "6px" }}>
              {(["hints", "complexity", "edgeCases", "followUp"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  style={{
                    fontSize: "11px",
                    fontWeight: 600,
                    padding: "4px 10px",
                    borderRadius: 6,
                    border: 0,
                    background: activeTab === tab ? "var(--color-dark, #18181b)" : "transparent",
                    color: activeTab === tab ? "#fff" : "var(--color-muted, #71717a)",
                    cursor: "pointer",
                  }}
                >
                  {tab === "hints" ? "Progressive Hints" : tab === "complexity" ? "Complexity Analysis" : tab === "edgeCases" ? "Boundary Edge Cases" : "Follow-up Questions"}
                </button>
              ))}
            </div>

            {activeTab === "hints" && (
              <div>
                <p style={{ margin: "0 0 10px", fontSize: "12px", color: "var(--color-muted, #71717a)" }}>
                  Revealing progressive hints helps train your problem-solving instinct without giving away full code spoilers.
                </p>
                {guidance.hints.map((hint, idx) => {
                  const isRevealed = idx < hintLevel;
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: "10px 14px",
                        marginBottom: "8px",
                        borderRadius: 8,
                        background: isRevealed ? "rgba(128,201,70,0.08)" : "var(--bg-muted, #f4f4f5)",
                        border: isRevealed ? "1px solid rgba(128,201,70,0.3)" : "1px dashed var(--border-color, #e5e7eb)",
                        fontSize: "12px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <b>Hint {idx + 1} of {guidance.hints.length}</b>
                        {!isRevealed && idx === hintLevel && (
                          <button
                            type="button"
                            onClick={() => setHintLevel((c) => c + 1)}
                            className="button button-outline button-small"
                            style={{ fontSize: "10px", padding: "2px 8px", height: "auto" }}
                          >
                            <Lightbulb size={12} /> Reveal Hint {idx + 1}
                          </button>
                        )}
                      </div>
                      {isRevealed ? (
                        <p style={{ margin: "6px 0 0", lineHeight: 1.5 }}>{hint}</p>
                      ) : (
                        <p style={{ margin: "4px 0 0", color: "var(--color-muted, #71717a)", fontStyle: "italic", fontSize: "11px" }}>
                          Locked — click reveal when you need a gentle push.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === "complexity" && (
              <div style={{ fontSize: "12px", lineHeight: 1.5 }}>
                <div style={{ display: "flex", gap: "1rem", marginBottom: "10px" }}>
                  <div style={{ flex: 1, padding: "8px 12px", background: "var(--bg-muted, #f4f4f5)", borderRadius: 6 }}>
                    <small style={{ color: "var(--color-muted, #71717a)", display: "block" }}>Target Time Complexity</small>
                    <b style={{ color: "#80c946", fontSize: "13px" }}>{guidance.optimalComplexity.time}</b>
                  </div>
                  <div style={{ flex: 1, padding: "8px 12px", background: "var(--bg-muted, #f4f4f5)", borderRadius: 6 }}>
                    <small style={{ color: "var(--color-muted, #71717a)", display: "block" }}>Target Auxiliary Space</small>
                    <b style={{ color: "#3b82f6", fontSize: "13px" }}>{guidance.optimalComplexity.space}</b>
                  </div>
                </div>
                <p style={{ margin: 0 }}>{guidance.optimalComplexity.explanation}</p>
              </div>
            )}

            {activeTab === "edgeCases" && (
              <div style={{ fontSize: "12px" }}>
                <p style={{ margin: "0 0 8px", color: "var(--color-muted, #71717a)" }}>
                  Interviewers routinely evaluate whether you tested your solution against these edge cases:
                </p>
                <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                  {guidance.edgeCases.map((ec, i) => <li key={i}>{ec}</li>)}
                </ul>
              </div>
            )}

            {activeTab === "followUp" && (
              <div style={{ fontSize: "12px" }}>
                <p style={{ margin: "0 0 8px", color: "var(--color-muted, #71717a)" }}>
                  Deep-dive questions an interviewer is likely to ask once you submit:
                </p>
                <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                  {guidance.followUpQuestions.map((q, i) => <li key={i}>{q}</li>)}
                </ul>
              </div>
            )}
          </article>

          <section className="practice-editor panel-card">
            <div className="practice-editor-toolbar">
              <div><Code2 size={16}/><b>Solution editor</b></div>
              <label>
                Language
                <select aria-label="Programming language" value={language} onChange={(e) => setLanguage(e.target.value as CodingLanguage)}>
                  {CODING_LANGUAGES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
            </div>
            <CodeEditor
              value={code}
              onChange={setCode}
              language={language}
              height="400px"
              readOnly={submitting}
            />
            <div className="practice-editor-footer">
              <span>{notice || "Drafts are saved locally in this browser."}</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="button button-outline button-small" onClick={resetDraft} disabled={submitting}>
                  <RotateCcw size={14}/> Reset
                </button>
                <button className="button button-outline button-small" onClick={saveDraft} disabled={submitting}>
                  <Check size={14}/> Save draft
                </button>
                <button className="button button-lime button-small" onClick={submitSolution} disabled={submitting || !code.trim()}>
                  {submitting ? <><Loader2 size={14} className="spin"/> Evaluating…</> : <><Send size={14}/> Submit & Analyze</>}
                </button>
              </div>
            </div>
          </section>

          {evalResult && (
            <section className="panel-card" style={{ padding: 20, borderRadius: 12, border: "1.5px solid #80c946" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {evalResult.testsPassed === evalResult.testsTotal && evalResult.score > 0
                    ? <CheckCircle2 size={18} style={{ color: "#80c946" }} />
                    : <AlertTriangle size={18} style={{ color: "#f59e0b" }} />}
                  <b>{evalResult.status}</b>
                </div>
                <div style={{ fontSize: 12, color: "var(--color-muted)" }}>
                  {evalResult.executionConfigured
                    ? `${evalResult.testsPassed}/${evalResult.testsTotal} tests · Score: ${evalResult.score}/100 · ${evalResult.runtimeMs} ms`
                    : "Judge0 execution not configured (JUDGE0_BASE_URL missing in .env) — static Gemini review only"}
                </div>
              </div>

              {(evalResult.compileOutput || evalResult.stderr) && (
                <pre style={{ padding: 10, borderRadius: 8, background: "rgba(239,68,68,0.1)", color: "#dc2626", fontSize: 12, overflowX: "auto", marginBottom: 12 }}>
                  {evalResult.compileOutput || evalResult.stderr}
                </pre>
              )}

              {evalResult.analysisError && (
                <p style={{ fontSize: 12, color: "#dc2626" }}>Gemini review unavailable: {evalResult.analysisError}</p>
              )}

              {evalResult.analysis && (
                <div style={{ display: "grid", gap: 12, fontSize: 12 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                    <div style={{ padding: 10, borderRadius: 8, background: "var(--panel-bg)" }}>
                      <small style={{ color: "var(--color-muted)" }}>Time Complexity</small>
                      <div style={{ fontWeight: 700, color: "#80c946" }}>{evalResult.analysis.timeComplexity}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: "var(--panel-bg)" }}>
                      <small style={{ color: "var(--color-muted)" }}>Space Complexity</small>
                      <div style={{ fontWeight: 700, color: "#3b82f6" }}>{evalResult.analysis.spaceComplexity}</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: "var(--panel-bg)" }}>
                      <small style={{ color: "var(--color-muted)" }}>Algorithm</small>
                      <div style={{ fontWeight: 700 }}>{evalResult.analysis.algorithmSelection}</div>
                    </div>
                  </div>
                  <div><b>Correctness:</b> {evalResult.analysis.logicalCorrectness}</div>
                  <div><b>Readability:</b> {evalResult.analysis.readability}</div>
                  {evalResult.analysis.mistakes.length > 0 && (
                    <div><b>Identified Mistakes:</b><ul style={{ margin: "4px 0", paddingLeft: 18 }}>{evalResult.analysis.mistakes.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
                  )}
                  {evalResult.analysis.improvements.length > 0 && (
                    <div><b>Suggested Improvements:</b><ul style={{ margin: "4px 0", paddingLeft: 18 }}>{evalResult.analysis.improvements.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
                  )}
                  {evalResult.analysis.optimizedApproach && (
                    <div><b>Optimized Approach:</b> {evalResult.analysis.optimizedApproach}</div>
                  )}
                </div>
              )}
            </section>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12, marginTop: 16 }}>
            <div className="practice-hint" style={{ margin: 0 }}>
              <b>Run code in a clash</b>
              <span>Compete against peers or practice algorithmic solutions with instant sandbox verification.</span>
              <Link href="/coding-clash" className="button button-lime button-small">
                Open Coding Clash <Swords size={14}/>
              </Link>
            </div>
            <div className="practice-hint" style={{ margin: 0, borderColor: "rgba(128, 201, 70, 0.3)" }}>
              <b>System Design Lab</b>
              <span>Design distributed microservices, cache invalidation, and evaluate single points of failure.</span>
              <Link href="/practice/system-design" className="button button-dark button-small">
                Open System Design Lab <Layers size={14}/>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

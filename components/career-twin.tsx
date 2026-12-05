"use client";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

type CareerTwinProps = {
  candidateName: string;
  avgCodingScore: number | null;
  avgInterviewScore: number | null;
  latestAtsScore: number | null;
  practiceCount: number;
  interviewCount: number;
  clashesWon: number;
  detectedSkills: string[];
};

export function AICareerTwin({
  candidateName,
  avgCodingScore,
  avgInterviewScore,
  latestAtsScore,
  practiceCount,
  interviewCount,
  clashesWon,
  detectedSkills,
}: CareerTwinProps) {
  const metrics = [
    {
      label: "Coding Readiness",
      score: avgCodingScore,
      detail: practiceCount > 0 ? `${practiceCount} coding submission(s) recorded` : "No coding submissions yet",
      href: "/practice",
      cta: "Practice DSA",
    },
    {
      label: "Interview Readiness",
      score: avgInterviewScore,
      detail: interviewCount > 0 ? `${interviewCount} interview session(s) completed` : "No AI interviews completed yet",
      href: "/interview",
      cta: "Start Interview",
    },
    {
      label: "Resume ATS Readiness",
      score: latestAtsScore,
      detail: latestAtsScore !== null ? "Based on your latest analyzed resume" : "Upload a resume to measure ATS fit",
      href: "/dashboard",
      cta: "Analyze Resume",
    },
  ];

  const availableScores = [avgCodingScore, avgInterviewScore, latestAtsScore].filter(
    (v): v is number => v !== null
  );
  const overallReadiness =
    availableScores.length > 0
      ? Math.round(availableScores.reduce((a, b) => a + b, 0) / availableScores.length)
      : null;

  return (
    <section className="panel" style={{ marginTop: "24px", padding: "24px", borderRadius: 16 }}>
      <div className="panel-heading" style={{ marginBottom: "18px" }}>
        <div>
          <div className="panel-kicker" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Sparkles size={13} style={{ color: "#80c946" }} /> CAREER READINESS SNAPSHOT
          </div>
          <h3 style={{ fontSize: "1.35rem", margin: "4px 0 0" }}>
            {candidateName}&apos;s Verified Progress
          </h3>
        </div>
        <span style={{ fontSize: "11px", fontWeight: 700, padding: "4px 10px", borderRadius: 6, background: "rgba(128,201,70,0.15)", color: "#4d7c0f" }}>
          {overallReadiness !== null ? `${overallReadiness}% OVERALL` : "AWAITING ACTIVITY"}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
        {metrics.map((m) => (
          <div
            key={m.label}
            style={{
              background: "var(--panel-bg)",
              padding: "16px",
              borderRadius: 12,
              border: "1px solid var(--border-color, #e5e7eb)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--color-muted, #71717a)" }}>
                {m.label.toUpperCase()}
              </div>
              <div style={{ fontSize: "1.8rem", fontWeight: 800, margin: "6px 0", color: m.score !== null ? "#80c946" : "var(--color-muted, #71717a)" }}>
                {m.score !== null ? `${m.score}%` : "—"}
              </div>
              <div style={{ fontSize: "12px", color: "var(--color-muted, #71717a)" }}>{m.detail}</div>
            </div>
            <Link href={m.href} className="button button-outline button-small" style={{ justifyContent: "space-between", fontSize: "11px" }}>
              <span>{m.cta}</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--border-color, #e5e7eb)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: "var(--color-muted, #71717a)" }}>VERIFIED SKILLS:</span>
          {detectedSkills.length > 0 ? (
            detectedSkills.map((skill) => (
              <span key={skill} style={{ fontSize: 11, padding: "2px 8px", borderRadius: 999, background: "rgba(128,201,70,0.14)", color: "#3f6212", fontWeight: 600 }}>
                {skill}
              </span>
            ))
          ) : (
            <span style={{ fontSize: 12, color: "var(--color-muted, #71717a)" }}>
              No skills recorded yet — upload a resume or update your profile.
            </span>
          )}
        </div>
        <span style={{ fontSize: 12, color: "var(--color-muted, #71717a)" }}>
          Clashes won: <b>{clashesWon}</b>
        </span>
      </div>
    </section>
  );
}

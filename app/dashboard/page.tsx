import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ArrowUpRight, CalendarDays, CheckCircle2, CirclePlay, Code2, Flame, Sparkles, Swords, Trophy } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { StatCard } from "@/components/stat-card";
import { AICareerTwin } from "@/components/career-twin";
import { ResumeOptimizer } from "@/components/resume-optimizer";
import { getSession } from "@/lib/session";
import { getStudentDashboardData } from "@/lib/dashboard-data";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login/student");
  }

  const data = await getStudentDashboardData(session.userId);
  const firstName = data.user.name.trim().split(" ")[0] || "Student";
  const { stats, weeklyActivity, recentApplications, recentMatches, recentInterviews, recentQuizzes } = data;

  const maxActivity = Math.max(1, ...weeklyActivity.map((d) => d.count));
  const chartPoints = weeklyActivity.map((d, idx) => {
    const x = Math.round((idx / Math.max(1, weeklyActivity.length - 1)) * 500);
    const y = Math.round(135 - (d.count / maxActivity) * 115);
    return `${x},${y}`;
  });
  const polylinePath = `M${chartPoints.join(" L")}`;
  const areaPath = `${polylinePath} L500,150 L0,150 Z`;

  return (
    <AppShell title="Overview" subtitle="Your real-time recruitment, coding, and interview progress.">
      <section className="welcome-banner">
        <div className="welcome-copy">
          <div className="welcome-pill"><Sparkles size={13}/> STUDENT WORKSPACE</div>
          <h2>Hey {firstName}, ready to<br/>make some <em>moves?</em></h2>
          <p>Track your real coding clashes, ATS resume scores, interviews, and job applications.</p>
          <div className="welcome-actions">
            <Link className="button button-dark" href="/interview"><CirclePlay size={16}/> Start an interview</Link>
            <Link className="banner-text-link" href="/coding-clash">Jump into a clash <ArrowRight size={15}/></Link>
          </div>
        </div>
        <div className="welcome-illustration">
          <div className="welcome-ring ring-a"/>
          <div className="welcome-ring ring-b"/>
          <div className="welcome-center"><Swords size={35}/></div>
          <span className="welcome-float float-a"><Flame size={16}/> {stats.streakDays} day streak</span>
          <span className="welcome-float float-b"><Trophy size={16}/> {stats.clashesWon} wins</span>
        </div>
        <span className="banner-index">01 / OVERVIEW</span>
      </section>

      <div className="stats-grid">
        <StatCard
          label="Practice & interviews"
          value={String(stats.practiceSessions)}
          change={`${stats.interviewsCount} interviews`}
          detail={`${stats.practiceSubmissionsCount} coding`}
          tone="purple"
        />
        <StatCard
          label="Coding score"
          value={stats.avgCodingScore !== null ? `${stats.avgCodingScore}%` : "—"}
          change={stats.clashesPlayed > 0 ? `${stats.clashesPlayed} clashes` : "No clashes"}
          detail="average score"
          tone="green"
        />
        <StatCard
          label="Clashes won"
          value={String(stats.clashesWon)}
          change={`${stats.applicationsCount} applications`}
          detail={`${stats.quizzesCompleted} quizzes`}
          tone="orange"
        />
        <StatCard
          label="Latest ATS score"
          value={stats.latestAtsScore !== null ? `${stats.latestAtsScore}/100` : "—"}
          change={`${stats.streakDays}d streak`}
          detail="resume readiness"
          tone="blue"
        />
      </div>

      <AICareerTwin
        candidateName={firstName}
        avgCodingScore={stats.avgCodingScore}
        avgInterviewScore={stats.avgInterviewScore}
        latestAtsScore={stats.latestAtsScore}
        practiceCount={stats.practiceSubmissionsCount}
        interviewCount={stats.interviewsCount}
        clashesWon={stats.clashesWon}
        detectedSkills={data.detectedSkills}
      />

      <ResumeOptimizer />

      <div className="dashboard-columns">
        <section className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">YOUR ACTIVITY (LAST 7 DAYS)</div>
              <h3>Progress, in motion.</h3>
            </div>
            <span style={{ fontSize: 12, color: "var(--color-muted, #71717a)" }}>
              {weeklyActivity.reduce((s, d) => s + d.count, 0)} events
            </span>
          </div>
          <div className="activity-chart">
            <div className="chart-y-labels">
              <span>{maxActivity}</span>
              <span>{Math.round(maxActivity * 0.5)}</span>
              <span>0</span>
            </div>
            <div className="chart-area">
              <div className="chart-grid-lines"><i/><i/><i/></div>
              <svg viewBox="0 0 500 150" preserveAspectRatio="none" aria-label="Weekly activity trend">
                <defs>
                  <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a9ee62" stopOpacity=".34"/>
                    <stop offset="100%" stopColor="#a9ee62" stopOpacity="0"/>
                  </linearGradient>
                </defs>
                <path d={areaPath} fill="url(#chartFill)"/>
                <path d={polylinePath} fill="none" stroke="#80c946" strokeWidth="3" vectorEffect="non-scaling-stroke" strokeLinecap="round"/>
              </svg>
              <div className="chart-x-labels">
                {weeklyActivity.map((d, idx) => (
                  <span key={`${d.label}-${idx}`}>{d.label} ({d.count})</span>
                ))}
              </div>
            </div>
          </div>
          <div className="chart-legend">
            <span><i className="legend-dot lime-dot"/> Completed sessions, submissions & applications</span>
          </div>
        </section>

        <section className="panel next-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">QUICK ACTIONS</div>
              <h3>Continue your prep.</h3>
            </div>
            <CalendarDays size={18} className="muted-icon"/>
          </div>
          <div className="next-list">
            <Link href="/interview" className="next-item">
              <span className="next-icon purple-bg"><Sparkles size={17}/></span>
              <span className="next-copy"><b>AI Mock Interview</b><small>{stats.interviewsCount} completed</small></span>
              <ArrowUpRight size={16}/>
            </Link>
            <Link href="/practice" className="next-item">
              <span className="next-icon lime-bg"><Code2 size={17}/></span>
              <span className="next-copy"><b>Coding Practice</b><small>{stats.practiceSubmissionsCount} submissions</small></span>
              <ArrowUpRight size={16}/>
            </Link>
            <Link href="/hiring" className="next-item">
              <span className="next-icon orange-bg"><CheckCircle2 size={17}/></span>
              <span className="next-copy"><b>Open Roles & Quizzes</b><small>{stats.applicationsCount} applications sent</small></span>
              <ArrowUpRight size={16}/>
            </Link>
          </div>
        </section>
      </div>

      <div className="bottom-panels">
        <section className="panel skills-panel">
          <div className="panel-heading">
            <div>
              <div className="panel-kicker">RECENT ACTIVITY LOG</div>
              <h3>Applications, Clashes & Quizzes</h3>
            </div>
            <Link href="/hiring" className="small-text-link">Browse roles <ArrowRight size={14}/></Link>
          </div>
          {recentApplications.length === 0 && recentMatches.length === 0 && recentInterviews.length === 0 && recentQuizzes.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--color-muted, #71717a)", margin: "12px 0" }}>
              No activity recorded yet. Start a coding practice, join a Coding Clash, take a quiz, or apply to an open job to see your real history here.
            </p>
          ) : (
            <div style={{ display: "grid", gap: 8, fontSize: 12 }}>
              {recentApplications.map((app) => (
                <div key={app.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 10px", borderRadius: 8, background: "var(--panel-bg)" }}>
                  <span>Applied: <b>{app.job.title}</b> · {app.job.company.name}</span>
                  <span style={{ fontWeight: 700 }}>{app.status}</span>
                </div>
              ))}
              {recentMatches.map((m) => (
                <div key={m.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 10px", borderRadius: 8, background: "var(--panel-bg)" }}>
                  <span>Clash ({m.difficulty} · {m.language}): <b>{m.problemSlug}</b></span>
                  <span style={{ fontWeight: 700, color: m.isWinner ? "#80c946" : "inherit" }}>
                    {m.score}/100 {m.isWinner ? "· Won" : ""}
                  </span>
                </div>
              ))}
              {recentQuizzes.map((q) => (
                <div key={q.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 10px", borderRadius: 8, background: "var(--panel-bg)" }}>
                  <span>Quiz: <b>{q.quiz.title}</b> ({q.quiz.company.name})</span>
                  <span style={{ fontWeight: 700 }}>{q.score}/{q.totalMarks} ({q.percentage}%)</span>
                </div>
              ))}
              {recentInterviews.map((iv) => (
                <div key={iv.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 10px", borderRadius: 8, background: "var(--panel-bg)" }}>
                  <span>Interview ({iv.type} · {iv.level})</span>
                  <span style={{ fontWeight: 700 }}>{iv.score !== null ? `${iv.score}/100` : iv.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel streak-panel">
          <div className="streak-top">
            <span className="streak-icon"><Flame size={19}/></span>
            <span className="streak-label">YOUR STREAK</span>
            <span className="streak-days">{String(stats.streakDays).padStart(2, "0")} <small>DAYS</small></span>
          </div>
          <h3>{stats.streakDays > 0 ? "Consistency looks good on you." : "Start your streak today."}</h3>
          <p>{stats.streakDays > 0 ? "One focused session a day adds up. Keep it going." : "Complete a coding challenge, interview, or resume scan today."}</p>
          <div className="week-days">
            {weeklyActivity.map((d, i) => (
              <div key={i} className={d.count > 0 ? "day-complete" : ""}>
                <span>{d.label[0]}</span><i>{d.count > 0 ? <CheckCircle2 size={14}/> : "·"}</i>
              </div>
            ))}
          </div>
          <Link href="/coding-clash" className="text-link">Enter Coding Clash <ArrowRight size={14}/></Link>
        </section>
      </div>
    </AppShell>
  );
}

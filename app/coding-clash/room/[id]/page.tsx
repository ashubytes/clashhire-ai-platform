"use client";
import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { io } from "socket.io-client";
import { getProblem, getProblemStarter, type CodingLanguage } from "@/lib/coding-problems";
import { CodeEditor } from "@/components/code-editor";
import {
  ArrowLeft, Bot, Check, CheckCircle2, Clock3, Code2, Loader2,
  Play, Send, Trophy, Users, XCircle, Zap,
} from "lucide-react";

type RoomData = {
  id: string;
  code: string;
  language: string;
  difficulty: string;
  durationMinutes: number;
  status: string;
  host: { id: string; name: string };
  participants: { userId: string; isReady: boolean; user: { id: string; name: string } }[];
  matches: {
    id: string;
    mode: string;
    status: string;
    problemSlug: string;
    aiOpponentLabel: string | null;
    startedAt: string;
    results: {
      id: string;
      userId: string | null;
      score: number;
      testsPassed: number;
      testsTotal: number;
      runtimeMs?: number | null;
      status?: string | null;
      feedback?: string | null;
      isWinner: boolean;
      user?: { id: string; name: string } | null;
    }[];
  }[];
};

function getStarterCode(language: string, slug: string): string {
  return getProblemStarter(slug, language as CodingLanguage);
}

export default function RoomPage() {
  const params = useParams();
  const roomId = params?.id as string;

  const [room, setRoom] = useState<RoomData | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    testsPassed: number;
    testsTotal: number;
    score: number;
    runtimeMs?: number;
    isWinner?: boolean;
    notice?: string;
    status?: string;
    feedback?: string;
  } | null>(null);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [proctorWarning, setProctorWarning] = useState("");

  const fetchRoom = useCallback(async () => {
    try {
      const res = await fetch(`/api/rooms/${roomId}`);
      const data = await res.json();
      if (res.ok) {
        setRoom(data.data.room);
        if (data.data.currentUserId) setCurrentUserId(data.data.currentUserId);
        const match = data.data.room.matches?.[0];
        if (match) setCode((current) => current || getStarterCode(data.data.room.language, match.problemSlug));
      } else {
        setError(data.error ?? "Failed to load room.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    void fetchRoom();
    const socket = io({ withCredentials: true, reconnection: true, reconnectionAttempts: Infinity });
    let fallback: ReturnType<typeof setInterval> | undefined;
    let disposed = false;
    const startFallback = () => { if (!fallback) fallback = setInterval(() => void fetchRoom(), 5000); };
    const stopFallback = () => { if (fallback) clearInterval(fallback); fallback = undefined; };
    const sync = (payload?: unknown) => {
      if (payload && typeof payload === "object" && "id" in payload) {
        const current = payload as RoomData;
        setRoom(current);
        const match = current.matches?.[0];
        if (match) setCode((value) => value || getStarterCode(current.language, match.problemSlug));
        setLoading(false);
      } else void fetchRoom();
    };
    socket.on("connect", () => { stopFallback(); socket.emit("room:join", roomId, (result: { ok: boolean; error?: string }) => { if (!result.ok) setError(result.error || "Could not join live room."); }); });
    socket.on("connect_error", () => { if (!disposed) startFallback(); });
    socket.on("disconnect", () => { if (!disposed) startFallback(); });
    socket.on("room:sync", sync);
    socket.on("participant:ready", () => void fetchRoom());
    socket.on("match:start", () => void fetchRoom());
    socket.on("match:result", () => void fetchRoom());
    return () => { disposed = true; stopFallback(); socket.disconnect(); };
  }, [fetchRoom]);

  // Countdown timer
  useEffect(() => {
    if (!room?.matches?.[0]) return;
    const match = room.matches[0];
    if (match.status !== "IN_PROGRESS") return;

    const startedAt = new Date(match.startedAt).getTime();
    const durationMs = room.durationMinutes * 60 * 1000;
    const endsAt = startedAt + durationMs;

    const tick = () => {
      const remaining = Math.max(0, Math.floor((endsAt - Date.now()) / 1000));
      setTimeLeft(remaining);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [room]);

  // Arena focus and tab switch proctoring
  useEffect(() => {
    const isMatchActive = room?.matches?.[0]?.status === "IN_PROGRESS";
    if (!isMatchActive) return;

    const handleVisibility = () => {
      if (document.hidden) {
        setProctorWarning("Arena Notice: Tab switch detected during active match.");
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [room]);

  async function toggleReady() {
    try {
      await fetch(`/api/rooms/${roomId}`, { method: "PATCH" });
      fetchRoom();
    } catch { /* ignore */ }
  }

  async function submitCode() {
    const match = room?.matches?.[0];
    if (!match || match.status !== "IN_PROGRESS") return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/matches/${match.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language: room.language }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubmitResult({
          ...data.data.result,
          notice: data.data.notice,
          status: data.data.status,
          feedback: data.data.feedback,
        });
        fetchRoom();
      } else {
        setError(data.error ?? "Submission failed.");
      }
    } catch {
      setError("Network error during submission.");
    } finally {
      setSubmitting(false);
    }
  }

  function formatTime(secs: number): string {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  if (loading) {
    return (
      <div className="room-loading">
        <Loader2 size={32} className="spin" />
        <p>Loading room…</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="room-error">
        <h2>{error || "Room not found"}</h2>
        <Link href="/coding-clash" className="button button-dark">
          <ArrowLeft size={16} /> Back to Coding Clash
        </Link>
      </div>
    );
  }

  const match = room.matches?.[0];
  const problem = match ? getProblem(match.problemSlug) : null;
  const isWaiting = room.status === "WAITING";
  const isActive = match?.status === "IN_PROGRESS";
  const isFinished = match?.status === "FINISHED";
  const myResult = match?.results?.find((r) => (currentUserId ? r.userId === currentUserId : r.userId !== null));
  const opponentResult = match?.results?.find((r) => (currentUserId ? r.userId !== currentUserId : r.userId === null));
  const opponentName =
    match?.aiOpponentLabel ||
    opponentResult?.user?.name ||
    room.participants.find((p) => p.userId !== currentUserId)?.user.name ||
    "Opponent";
  const isDraw = Boolean(isFinished && myResult && opponentResult && !myResult.isWinner && !opponentResult.isWinner);

  return (
    <div className="room-page">
      {/* ── Header ── */}
      <header className="room-header">
        <Link href="/coding-clash" className="back-home">
          <ArrowLeft size={16} /> Back
        </Link>
        <div className="room-header-center">
          <div className="mini-brand"><span>✳</span> CLASH ARENA</div>
          <span className="live-chip"><i /> {isWaiting ? "WAITING" : isActive ? "LIVE" : "FINISHED"}</span>
        </div>
        <div className="room-header-right">
          <span className="room-code-badge">Room: <b>{room.code}</b></span>
          {isActive && timeLeft !== null && (
            <span className="timer-badge">
              <Clock3 size={14} /> {formatTime(timeLeft)}
            </span>
          )}
        </div>
      </header>

      {/* ── Waiting room ── */}
      {isWaiting && (
        <div className="waiting-room">
          <div className="waiting-card">
            <div className="live-label"><span /> WAITING FOR PLAYERS</div>
            <h2>Room <em>{room.code}</em></h2>
            <p>Share the room code with your opponent. The match starts when all players are ready.</p>

            <div className="participants-list">
              {room.participants.map((p) => (
                <div key={p.userId} className={`participant-row ${p.isReady ? "ready" : ""}`}>
                  <div className="avatar avatar-purple">{p.user.name.split(" ").map((s) => s[0]).join("").slice(0, 2)}</div>
                  <span>{p.user.name} {p.userId === room.host.id ? "(Host)" : ""}</span>
                  <span className={`ready-badge ${p.isReady ? "ready" : "waiting"}`}>
                    {p.isReady ? <><Check size={12} /> Ready</> : "Waiting…"}
                  </span>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", gap: "1rem", marginTop: "1.5rem" }}>
              <button className="button button-lime" onClick={toggleReady}>
                <Play size={16} fill="currentColor" /> Mark as ready
              </button>
              <button
                className="copy-button"
                onClick={() => navigator.clipboard.writeText(room.code)}
              >
                Copy room code
              </button>
            </div>

            <div className="clash-widget-foot" style={{ marginTop: "1.25rem" }}>
              <span><Users size={14} /> {room.participants.length} participant{room.participants.length !== 1 ? "s" : ""}</span>
              <span><Zap size={13} /> {room.difficulty} · {room.language}</span>
            </div>
          </div>
        </div>
      )}

      {/* ── Active match ── */}
      {isActive && problem && (
        <div className="match-layout">
          {proctorWarning && (
            <div className="inline-notice" style={{ gridColumn: "1 / -1", marginBottom: "0.75rem", background: "#fef2f2", color: "#b91c1c", borderColor: "#fca5a5" }}>
              {proctorWarning}
            </div>
          )}
          {/* Problem panel */}
          <aside className="problem-panel">
            <div className="problem-header">
              <span className="difficulty-badge">{problem.difficulty}</span>
              <h2>{problem.title}</h2>
            </div>
            <div className="problem-description">
              <pre>{problem.prompt}</pre>
              <hr style={{ border: "none", borderTop: "1px solid var(--border)" }} />
              <pre>{problem.examples}</pre>
              <Link className="practice-shortcut" href={`/practice?problem=${encodeURIComponent(match.problemSlug)}`}>Open in practice workspace <ArrowLeft size={13}/></Link>
            </div>

            {/* Opponents */}
            <div className="opponents-panel">
              <div className="panel-kicker">PLAYERS</div>
              {room.participants.map((p) => (
                <div key={p.userId} className="opponent-row">
                  <div className="avatar avatar-purple">{p.user.name.split(" ").map((s) => s[0]).join("").slice(0, 2)}</div>
                  <span>{p.user.name}</span>
                  <span className="online-dot" />
                </div>
              ))}
              {match.aiOpponentLabel && (
                <div className="opponent-row">
                  <div className="avatar avatar-lime"><Code2 size={16} /></div>
                  <span>{match.aiOpponentLabel}</span>
                  <span className="online-dot" style={{ background: "#f97316" }} />
                </div>
              )}
            </div>
          </aside>

          {/* Editor panel */}
          <div className="editor-panel">
            <div className="editor-topbar" style={{ flexWrap: "wrap", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span><Code2 size={15} /> {room.language.toUpperCase()}</span>
                <span>{problem.title}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {timeLeft !== null && (
                  <span className="timer-badge">
                    <Clock3 size={13} /> {formatTime(timeLeft)}
                  </span>
                )}
              </div>
            </div>
            <CodeEditor
              value={code}
              onChange={setCode}
              language={room.language}
              height="440px"
              readOnly={submitting || !!submitResult}
            />
            <div className="editor-footer">
              {submitResult ? (
                <div className="submit-result" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.35rem", width: "100%" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    {submitResult.testsPassed === submitResult.testsTotal && submitResult.score > 0
                      ? <CheckCircle2 size={16} style={{ color: "#a9ee62" }} />
                      : <XCircle size={16} style={{ color: "#f97316" }} />}
                    <span>
                      {submitResult.testsPassed}/{submitResult.testsTotal} tests passed
                      · Score: <b>{submitResult.score}</b>/100
                    </span>
                    {submitResult.status && (
                      <span
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          padding: "2px 8px",
                          borderRadius: "4px",
                          background: submitResult.score > 0 ? "rgba(169, 238, 98, 0.15)" : "rgba(239, 68, 68, 0.15)",
                          color: submitResult.score > 0 ? "#a9ee62" : "#f87171",
                          border: `1px solid ${submitResult.score > 0 ? "rgba(169, 238, 98, 0.3)" : "rgba(239, 68, 68, 0.3)"}`,
                        }}
                      >
                        {submitResult.status}
                      </span>
                    )}
                  </div>
                  {submitResult.notice && (
                    <small style={{ opacity: 0.85, color: submitResult.score > 0 ? "var(--color-brand, #80c946)" : "#f87171" }}>
                      {submitResult.notice}
                    </small>
                  )}
                  {submitResult.feedback && (
                    <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.7, lineHeight: 1.4, maxWidth: "600px" }}>
                      {submitResult.feedback}
                    </p>
                  )}
                </div>
              ) : (
                <button
                  className="button button-lime"
                  onClick={submitCode}
                  disabled={submitting || !code.trim()}
                >
                  {submitting ? (
                    <><Loader2 size={15} className="spin" /> Evaluating with Gemini AI…</>
                  ) : (
                    <><Send size={15} /> Submit solution</>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Finished ── */}
      {isFinished && match && (
        <div className="match-results">
          <Trophy size={48} style={{ color: "#f59e0b", marginBottom: "1rem" }} />
          <h2>Match Complete</h2>
          <p style={{ fontSize: 12, opacity: 0.7, marginBottom: "1rem" }}>
            Match ID: <code>{match.id}</code> · Problem: <b>{problem?.title ?? match.problemSlug}</b>
          </p>

          <div className="result-card">
            <div style={{ display: "flex", gap: "2rem", marginBottom: "1.25rem", justifyContent: "center" }}>
              <div style={{ textAlign: "center" }}>
                <b style={{ fontSize: "2rem", color: myResult && myResult.score > 0 ? "inherit" : "#ef4444" }}>
                  {myResult ? myResult.score : 0}
                </b>
                <small style={{ display: "block", opacity: 0.6 }}>Your Score</small>
              </div>
              {opponentResult && (
                <div style={{ textAlign: "center" }}>
                  <b style={{ fontSize: "2rem", color: "var(--color-brand, #80c946)" }}>{opponentResult.score}</b>
                  <small style={{ display: "block", opacity: 0.6 }}>{opponentName} Score</small>
                </div>
              )}
            </div>

            <div className={`result-verdict ${myResult?.isWinner ? "win" : "loss"}`}>
              {myResult?.isWinner ? (
                <><CheckCircle2 size={20} /> You won this clash!</>
              ) : isDraw ? (
                <><CheckCircle2 size={20} /> Match ended in a draw.</>
              ) : (
                <><XCircle size={20} /> {opponentName} won this round.</>
              )}
            </div>

            {myResult && (
              <div style={{ marginTop: "0.75rem", fontSize: 13, opacity: 0.85, display: "grid", gap: 4 }}>
                <div>Status: <b>{myResult.status ?? "Submitted"}</b> · Tests passed: <b>{myResult.testsPassed}/{myResult.testsTotal}</b></div>
                {typeof myResult.runtimeMs === "number" && <div>Execution time: <b>{myResult.runtimeMs} ms</b></div>}
                {myResult.feedback && <div style={{ fontSize: 12, opacity: 0.8 }}>{myResult.feedback}</div>}
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: "1rem", marginTop: "1.5rem" }}>
            <Link href="/coding-clash" className="button button-lime">
              <Bot size={16} /> New clash
            </Link>
            <Link href="/dashboard" className="button button-outline">
              <ArrowLeft size={16} /> Dashboard
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

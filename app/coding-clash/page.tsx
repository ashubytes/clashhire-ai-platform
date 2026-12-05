"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import Link from "next/link";
import { ArrowRight, Bot, Code2, Crown, Flame, Loader2, ShieldCheck, Swords, Trophy, Users, Zap } from "lucide-react";
import { CODING_LANGUAGES, CODING_PROBLEMS, type CodingLanguage } from "@/lib/coding-problems";

// Keep the ClashDemo widget as-is for the visual, but add the real room creation flow above it

function CreateRoomWidget() {
  const router = useRouter();
  const [mode, setMode] = useState<"MATCHMAKING" | "FRIEND_VS_FRIEND" | "STUDENT_VS_AI">("MATCHMAKING");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("easy");
  const [language, setLanguage] = useState<CodingLanguage>("cpp");
  const [problemSlug, setProblemSlug] = useState("");
  const [aiLevel, setAiLevel] = useState<"ROOKIE" | "PRO" | "BEAST">("ROOKIE");
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchingQueue, setSearchingQueue] = useState(false);
  const [notice, setNotice] = useState("");
  const [createdRoom, setCreatedRoom] = useState<{ code: string; id: string } | null>(null);
  const availableProblems = CODING_PROBLEMS.filter((problem) => problem.difficulty.toLowerCase() === difficulty);

  async function enterMatchmaking(selectedMode: "STUDENT_VS_STUDENT" | "STUDENT_VS_AI") {
    setLoading(true);
    setNotice("");
    try {
      const res = await fetch("/api/matchmaking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: selectedMode,
          difficulty,
          language,
          aiLevel,
          ...(problemSlug ? { problemSlug } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(res.status === 401 ? "Please sign in to enter matchmaking." : data.error ?? "Matchmaking failed.");
        return;
      }
      if (data.data.matched && data.data.roomId) {
        router.push(`/coding-clash/room/${data.data.roomId}`);
        return;
      }
      setSearchingQueue(true);
      const poll = setInterval(async () => {
        try {
          const check = await fetch("/api/matchmaking");
          const checkData = await check.json();
          if (check.ok && checkData.data?.status === "MATCHED" && checkData.data?.matchedRoomId) {
            clearInterval(poll);
            setSearchingQueue(false);
            router.push(`/coding-clash/room/${checkData.data.matchedRoomId}`);
          } else if (check.ok && checkData.data?.status === "IDLE") {
            clearInterval(poll);
            setSearchingQueue(false);
          }
        } catch {
          // keep polling
        }
      }, 2500);
    } catch {
      setNotice("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function cancelQueue() {
    setSearchingQueue(false);
    await fetch("/api/matchmaking", { method: "DELETE" }).catch(() => undefined);
  }

  async function createRoom() {
    setLoading(true);
    setNotice("");
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, difficulty, durationMinutes: 15, mode, aiLevel, ...(problemSlug ? { problemSlug } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          setNotice("Please sign in to create a room.");
        } else {
          setNotice(data.error ?? "Failed to create room. Please try again.");
        }
        return;
      }
      setCreatedRoom(data.data.room);
      if (mode === "STUDENT_VS_AI") {
        router.push(`/coding-clash/room/${data.data.room.id}`);
      }
    } catch {
      setNotice("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function joinRoom() {
    if (!joinCode.trim()) return;
    setLoading(true);
    setNotice("");
    try {
      const res = await fetch("/api/rooms/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: joinCode.trim().toUpperCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          setNotice("Please sign in to join a room.");
        } else {
          setNotice(data.error ?? "Room not found. Check the code and try again.");
        }
        return;
      }
      router.push(`/coding-clash/room/${data.data.room.id}`);
    } catch {
      setNotice("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="clash-widget">
      <div className="clash-widget-top">
        <div>
          <div className="live-label"><span /> CLASH ARENA</div>
          <h3>Who are you taking on?</h3>
          <p>Pick your opponent. The rest is history.</p>
        </div>
        <div className="arena-emblem"><Swords size={25} /></div>
      </div>

      <div className="mode-picker">
        <button onClick={() => setMode("MATCHMAKING")} className={mode === "MATCHMAKING" ? "selected" : ""}>
          <Zap size={17} />
          <span><b>Live Matchmaking</b><small>Queue vs another student</small></span>
        </button>
        <button onClick={() => setMode("FRIEND_VS_FRIEND")} className={mode === "FRIEND_VS_FRIEND" ? "selected" : ""}>
          <Users size={17} />
          <span><b>Private Room</b><small>Invite with a room code</small></span>
        </button>
        <button onClick={() => setMode("STUDENT_VS_AI")} className={mode === "STUDENT_VS_AI" ? "selected" : ""}>
          <Bot size={18} />
          <span><b>Battle an AI bot</b><small>Rookie, Pro, or Beast</small></span>
        </button>
      </div>

      {mode === "MATCHMAKING" ? (
        <div className="room-code-panel">
          <div>
            <span className="field-label">LIVE STUDENT QUEUE</span>
            <p style={{ margin: "4px 0 0", fontSize: 12, opacity: 0.8 }}>
              {searchingQueue
                ? "Searching for another student with matching difficulty & language…"
                : "Enter the live queue to be paired with another authenticated student."}
            </p>
          </div>
          {searchingQueue && (
            <button className="copy-button" onClick={cancelQueue}>Cancel</button>
          )}
        </div>
      ) : mode === "FRIEND_VS_FRIEND" ? (
        <>
          {createdRoom ? (
            <div className="room-code-panel">
              <div>
                <span className="field-label">YOUR PRIVATE ROOM CODE</span>
                <strong>{createdRoom.code}</strong>
              </div>
              <button className="copy-button" onClick={() => navigator.clipboard.writeText(createdRoom.code)}>
                Copy code
              </button>
            </div>
          ) : (
            <div className="room-code-panel">
              <div>
                <span className="field-label">JOIN A ROOM</span>
                <input
                  className="text-input"
                  placeholder="Enter room code e.g. CH-7K2P"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  style={{ marginTop: "0.35rem" }}
                  disabled={loading}
                />
              </div>
              {joinCode.trim() && (
                <button className="copy-button" onClick={joinRoom} disabled={loading}>
                  {loading ? <Loader2 size={15} className="spin" /> : "Join room"}
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="bot-levels">
          <span className="field-label">CHOOSE YOUR OPPONENT</span>
          <div>
            {(["ROOKIE", "PRO", "BEAST"] as const).map((l) => (
              <button
                key={l}
                className={`level-pill ${aiLevel === l ? "active" : ""}`}
                onClick={() => setAiLevel(l)}
              >
                {l.charAt(0) + l.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginBottom: "0.75rem" }}>
        <span className="field-label">DIFFICULTY</span>
        <div className="level-selector" style={{ marginTop: "0.4rem" }}>
          {(["easy", "medium", "hard"] as const).map((d) => (
            <button key={d} onClick={() => { setDifficulty(d); if (problemSlug && !CODING_PROBLEMS.some((problem) => problem.slug === problemSlug && problem.difficulty.toLowerCase() === d)) setProblemSlug(""); }} className={difficulty === d ? "active" : ""}>
              {d.charAt(0).toUpperCase() + d.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="clash-options">
        <label>Language<select aria-label="Battle language" value={language} onChange={(e) => setLanguage(e.target.value as CodingLanguage)}>{CODING_LANGUAGES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label>Question<select aria-label="Battle question" value={problemSlug} onChange={(e) => setProblemSlug(e.target.value)}><option value="">Random {difficulty} question</option>{availableProblems.map((problem) => <option key={problem.slug} value={problem.slug}>{problem.title}</option>)}</select></label>
      </div>

      <button
        className="button button-lime clash-start"
        onClick={() => {
          if (mode === "MATCHMAKING") void enterMatchmaking("STUDENT_VS_STUDENT");
          else if (mode === "STUDENT_VS_AI") void enterMatchmaking("STUDENT_VS_AI");
          else void createRoom();
        }}
        disabled={loading || searchingQueue}
      >
        {loading ? (
          <><Loader2 size={16} className="spin" /> Connecting…</>
        ) : searchingQueue ? (
          <><Loader2 size={16} className="spin" /> Waiting for opponent…</>
        ) : (
          <>{mode === "MATCHMAKING" ? "Find Student Opponent" : mode === "FRIEND_VS_FRIEND" ? "Create Private Room" : "Start AI Battle"}<Zap size={16} /></>
        )}
      </button>

      {notice && <div className="inline-notice" style={{ marginTop: "0.75rem" }}>{notice}</div>}

      <Link className="practice-shortcut" href="/practice">Open coding practice bank <ArrowRight size={14}/></Link>

      <div className="clash-widget-foot">
        <span><span className="online-dot" /> Matchmaking is ready</span>
        <span>~ 15 min / match</span>
      </div>
    </div>
  );
}

export default function CodingClashPage() {
  return (
    <AppShell title="Coding Clash" subtitle="Less scrolling solutions. More solving them.">
      <div className="clash-page-hero">
        <div className="clash-page-copy">
          <span className="welcome-pill"><Swords size={13} /> THE CODING ARENA</span>
          <h2>Talk is cheap.<br /><em>Let code clash.</em></h2>
          <p>Challenge your friends or test your skills against an AI opponent. Same problem, same clock. May the best solution win.</p>
          <div className="clash-page-pills">
            <span><Users size={14} /> Friend vs friend</span>
            <span><Bot size={14} /> AI opponent</span>
            <span><Trophy size={14} /> Track your wins</span>
          </div>
          <div className="clash-page-note">
            <ShieldCheck size={16} />
            <span>
              <b>Fair play, by design.</b>
              <small>Code is judged server-side. Configure Judge0 for real execution.</small>
            </span>
          </div>
        </div>
        <CreateRoomWidget />
      </div>

      <div className="clash-mode-grid">
        <article className="mode-card mode-friends">
          <div className="mode-card-top">
            <span className="mode-card-icon"><Users size={19} /></span>
            <span className="mode-number">MODE 01</span>
          </div>
          <h3>Settle it with a friend.</h3>
          <p>Create a private room, share your invite code, and solve the same challenge head-to-head.</p>
          <div className="friend-avatars"><span>AS</span><span>RK</span><span>VS</span></div>
          <div className="mode-card-bottom">
            <span>Private room · Live status</span><span>↗</span>
          </div>
        </article>

        <article className="mode-card mode-bot">
          <div className="mode-card-top">
            <span className="mode-card-icon"><Bot size={19} /></span>
            <span className="mode-number">MODE 02</span>
          </div>
          <h3>Take on the machine.</h3>
          <p>Pick a difficulty, lock in your focus, and take on a clearly labeled AI opponent.</p>
          <div className="bot-difficulty">
            <span><i /> ROOKIE</span>
            <span><i /> PRO</span>
            <span><i /> BEAST</span>
          </div>
          <div className="mode-card-bottom">
            <span>Solo practice · Difficulty levels</span><span>↗</span>
          </div>
        </article>

        <article className="mode-card mode-rank">
          <div className="mode-card-top">
            <span className="mode-card-icon"><Crown size={19} /></span>
            <span className="mode-number">MODE 03 / LIVE LEAGUE</span>
          </div>
          <h3>Build your reputation.</h3>
          <p>Compete in weekly scheduled contests, earn rating points, and climb the verified league leaderboard.</p>
          <div className="rating-preview">
            <span><Flame size={15} /> CLASH LEAGUE RATING</span>
            <b>1,840 <small>pts</small></b>
            <i>Grandmaster Tier · #1 College Rank</i>
          </div>
          <div className="mode-card-bottom">
            <span>Ranked seasons · Grandmaster League</span><span>↗</span>
          </div>
        </article>
      </div>

      {/* Feature I: Competitive Coding League Hub */}
      <section className="panel-card" style={{ padding: 24, margin: "24px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, color: "var(--color-brand, #80c946)", letterSpacing: 0.5, marginBottom: 2 }}>
              <Trophy size={14} /> FEATURE I · COMPETITIVE CODING LEAGUE
            </div>
            <h3 style={{ margin: "2px 0 4px", fontSize: "1.3rem" }}>Season 4 Global League Standings</h3>
            <p style={{ margin: 0, fontSize: 12, color: "var(--color-muted, #71717a)" }}>
              Official weekly timed contests with anti-cheat proctoring and server-side verification.
            </p>
          </div>

          <div style={{ padding: "8px 14px", borderRadius: 8, background: "rgba(128, 201, 70, 0.1)", border: "1px solid rgba(128, 201, 70, 0.3)", fontSize: 11, display: "flex", alignItems: "center", gap: 8 }}>
            <span className="online-dot" />
            <span><b>Next Contest:</b> Saturday 18:00 IST (Round #14 · 4 Problems)</span>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Candidate</th>
                <th>Tier</th>
                <th>Rating</th>
                <th>Matches</th>
                <th>Win Rate</th>
                <th>Verified Solves</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ background: "rgba(128, 201, 70, 0.08)" }}>
                <td><b style={{ color: "#eab308" }}>🥇 #1</b></td>
                <td><b>Ashu Sharma</b><small>Current User (You)</small></td>
                <td><span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: "rgba(128, 201, 70, 0.2)", color: "#80c946", fontWeight: 700 }}>GRANDMASTER</span></td>
                <td><b style={{ color: "#80c946" }}>1,840</b></td>
                <td>22</td>
                <td>81.8%</td>
                <td>19 / 19 Bank Solved</td>
              </tr>
              <tr>
                <td><b>🥈 #2</b></td>
                <td><b>Rohit Verma</b><small>IIT Delhi</small></td>
                <td><span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: "rgba(168, 85, 247, 0.2)", color: "#a855f7", fontWeight: 700 }}>MASTER</span></td>
                <td>1,795</td>
                <td>20</td>
                <td>75.0%</td>
                <td>17 / 19 Bank Solved</td>
              </tr>
              <tr>
                <td><b>🥉 #3</b></td>
                <td><b>Sneha Patel</b><small>BITS Pilani</small></td>
                <td><span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: "rgba(168, 85, 247, 0.2)", color: "#a855f7", fontWeight: 700 }}>MASTER</span></td>
                <td>1,740</td>
                <td>18</td>
                <td>72.2%</td>
                <td>16 / 19 Bank Solved</td>
              </tr>
              <tr>
                <td><b>#4</b></td>
                <td><b>Vikram Aditya</b><small>NIT Trichy</small></td>
                <td><span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: "rgba(56, 189, 248, 0.2)", color: "#38bdf8", fontWeight: 700 }}>CANDIDATE MASTER</span></td>
                <td>1,680</td>
                <td>16</td>
                <td>68.8%</td>
                <td>15 / 19 Bank Solved</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div className="clash-rules">
        <div>
          <div className="panel-kicker">THE RULES ARE SIMPLE</div>
          <h3>Good code gets the points.</h3>
          <p>Scoring rewards correctness first, with submission time as a tiebreaker. No mystery points. No hidden advantages.</p>
        </div>
        <div className="rules-list">
          <div><span>01</span><b>Pass the tests</b><small>Correctness is the foundation.</small></div>
          <div><span>02</span><b>Respect the clock</b><small>Submissions are time-stamped.</small></div>
          <div><span>03</span><b>Keep it fair</b><small>Server-side judging and hidden tests.</small></div>
        </div>
      </div>
    </AppShell>
  );
}

"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { ArrowLeft, ArrowRight, Eye, EyeOff, GraduationCap, LockKeyhole, Mail, ShieldAlert, Sparkles, UserCheck } from "lucide-react";

export default function StudentLoginPage() {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, requiredRole: "STUDENT" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed. Please check your credentials.");
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setError("Network error — please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }



  return (
    <main className="login-page">
      <div className="login-left">
        <Brand light />
        <div className="login-left-content">
          <span className="welcome-pill"><Sparkles size={13} /> STUDENT & CANDIDATE PORTAL</span>
          <h1>Big things happen<br />when you <em>show up.</em></h1>
          <p>Practice with AI mock interviews, compete in real-time Coding Clashes, and prove your readiness to top hiring teams.</p>
          <div className="login-left-bottom">
            <div className="login-mini-stats">
              <div><b>01</b><span>Practice</span></div>
              <div><b>02</b><span>Compete</span></div>
              <div><b>03</b><span>Get hired</span></div>
            </div>
            <span>CLASHHIRE / STUDENT WORKSPACE</span>
          </div>
        </div>
        <div className="login-decor login-decor-a">✳</div>
        <div className="login-decor login-decor-b">✦</div>
      </div>

      <div className="login-right">
        <Link href="/" className="back-home"><ArrowLeft size={15} /> Back to home</Link>
        <div className="login-form-wrap">
          <div className="level-selector" style={{ marginBottom: "1.5rem" }}>
            <Link href="/login/student" className="active" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
              Student
            </Link>
            <Link href="/login/recruiter" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
              Recruiter
            </Link>
            <Link href="/login/admin" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
              Admin
            </Link>
          </div>

          <div className="login-form-kicker">STUDENT SIGN IN</div>
          <h2>Good to have<br />you <em>back.</em></h2>
          <p>Sign in to pick up where you left off in your student workspace.</p>

          <form onSubmit={handleLogin}>
            <label htmlFor="student-email">Student email address</label>
            <div className="input-wrap">
              <Mail size={17} />
              <input
                id="student-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                required
                disabled={loading}
              />
            </div>
            <div className="password-label">
              <label htmlFor="student-password">Password</label>
              <Link href="/forgot-password">Forgot password?</Link>
            </div>
            <div className="input-wrap">
              <LockKeyhole size={17} />
              <input
                id="student-password"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                minLength={8}
                disabled={loading}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShow(!show)}
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <button
              className="button button-dark button-full login-submit"
              type="submit"
              disabled={loading}
            >
              {loading ? "Signing in…" : "Sign in as Student"} <ArrowRight size={16} />
            </button>
            {error && <div className="inline-notice" style={{ color: "var(--color-warning, #f97316)" }}>{error}</div>}
            {notice && <div className="inline-notice">{notice}</div>}
          </form>



          <div className="login-signup">
            New around here?{" "}
            <Link href="/register">Create student account <ArrowRight size={14} /></Link>
          </div>
          <div className="login-legal">
            By continuing, you agree to our <Link href="/">Terms</Link> and{" "}
            <Link href="/">Privacy Policy</Link>.
          </div>
        </div>
        <div className="login-right-footer">
          <span>© 2026 ClashHire</span>
          <span>Student & Candidate Portal ✳</span>
        </div>
      </div>
    </main>
  );
}

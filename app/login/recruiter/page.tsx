"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { ArrowLeft, ArrowRight, Briefcase, Eye, EyeOff, LockKeyhole, Mail, Sparkles, Users } from "lucide-react";

export default function RecruiterLoginPage() {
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
        body: JSON.stringify({ email, password, requiredRole: "RECRUITER" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed. Please verify your recruiter credentials.");
      } else {
        router.push("/recruiter");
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
          <span className="welcome-pill"><Sparkles size={13} /> RECRUITER & COMPANY PORTAL</span>
          <h1>Hire candidates<br />backed by <em>proof.</em></h1>
          <p>Create job openings, organize skills-first recruitment drives, and evaluate candidates with proctored assessments.</p>
          <div className="login-left-bottom">
            <div className="login-mini-stats">
              <div><b>01</b><span>Post roles</span></div>
              <div><b>02</b><span>Evaluate</span></div>
              <div><b>03</b><span>Hire faster</span></div>
            </div>
            <span>CLASHHIRE / RECRUITER PORTAL</span>
          </div>
        </div>
        <div className="login-decor login-decor-a">✳</div>
        <div className="login-decor login-decor-b">✦</div>
      </div>

      <div className="login-right">
        <Link href="/" className="back-home"><ArrowLeft size={15} /> Back to home</Link>
        <div className="login-form-wrap">
          <div className="level-selector" style={{ marginBottom: "1.5rem" }}>
            <Link href="/login/student" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
              Student
            </Link>
            <Link href="/login/recruiter" className="active" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
              Recruiter
            </Link>
            <Link href="/login/admin" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
              Admin
            </Link>
          </div>

          <div className="login-form-kicker">RECRUITER SIGN IN</div>
          <h2>Welcome back,<br /><em>recruiter.</em></h2>
          <p>Sign in to manage your company jobs and applicant pipeline.</p>

          <form onSubmit={handleLogin}>
            <label htmlFor="recruiter-email">Company email address</label>
            <div className="input-wrap">
              <Mail size={17} />
              <input
                id="recruiter-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="recruiter@company.com"
                required
                disabled={loading}
              />
            </div>
            <div className="password-label">
              <label htmlFor="recruiter-password">Password</label>
              <Link href="/forgot-password">Forgot password?</Link>
            </div>
            <div className="input-wrap">
              <LockKeyhole size={17} />
              <input
                id="recruiter-password"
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
              {loading ? "Signing in…" : "Sign in as Recruiter"} <ArrowRight size={16} />
            </button>
            {error && <div className="inline-notice" style={{ color: "var(--color-warning, #f97316)" }}>{error}</div>}
            {notice && <div className="inline-notice">{notice}</div>}
          </form>



          <div className="login-signup">
            Need a recruiter account?{" "}
            <Link href="/register">Register company <ArrowRight size={14} /></Link>
          </div>
          <div className="login-legal">
            By continuing, you agree to our <Link href="/">Terms</Link> and{" "}
            <Link href="/">Privacy Policy</Link>.
          </div>
        </div>
        <div className="login-right-footer">
          <span>© 2026 ClashHire</span>
          <span>Recruiter & Company Workspace ✳</span>
        </div>
      </div>
    </main>
  );
}

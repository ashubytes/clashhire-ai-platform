"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";

export default function AdminLoginPage() {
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
        body: JSON.stringify({ email, password, requiredRole: "ADMIN" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed. Please verify administrator credentials.");
      } else {
        router.push("/admin");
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
          <span className="welcome-pill"><ShieldCheck size={13} /> PLATFORM ADMINISTRATION</span>
          <h1>System control &<br />platform <em>oversight.</em></h1>
          <p>Oversee users, monitor company activity, audit rooms, and review platform-wide metrics in real time.</p>
          <div className="login-left-bottom">
            <div className="login-mini-stats">
              <div><b>01</b><span>Users</span></div>
              <div><b>02</b><span>Companies</span></div>
              <div><b>03</b><span>Metrics</span></div>
            </div>
            <span>CLASHHIRE / ADMIN CONSOLE</span>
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
            <Link href="/login/recruiter" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
              Recruiter
            </Link>
            <Link href="/login/admin" className="active" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}>
              Admin
            </Link>
          </div>

          <div className="login-form-kicker">ADMIN CONSOLE</div>
          <h2>Administrator<br /><em>sign in.</em></h2>
          <p>Authorized personnel only. Please sign in with your administrative account.</p>

          <form onSubmit={handleLogin}>
            <label htmlFor="admin-email">Admin email address</label>
            <div className="input-wrap">
              <Mail size={17} />
              <input
                id="admin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
                disabled={loading}
              />
            </div>
            <div className="password-label">
              <label htmlFor="admin-password">Password</label>
              <Link href="/forgot-password">Forgot password?</Link>
            </div>
            <div className="input-wrap">
              <LockKeyhole size={17} />
              <input
                id="admin-password"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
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
              {loading ? "Authenticating…" : "Sign in as Administrator"} <ArrowRight size={16} />
            </button>
            {error && <div className="inline-notice" style={{ color: "var(--color-warning, #f97316)" }}>{error}</div>}
            {notice && <div className="inline-notice">{notice}</div>}
          </form>



          <div className="login-signup">
            Not an administrator?{" "}
            <Link href="/login/student">Student login <ArrowRight size={14} /></Link>
          </div>
          <div className="login-legal">
            ClashHire Administrative Portal · Restricted access. All administrative actions are logged.
          </div>
        </div>
        <div className="login-right-footer">
          <span>© 2026 ClashHire</span>
          <span>Platform Administration ✳</span>
        </div>
      </div>
    </main>
  );
}

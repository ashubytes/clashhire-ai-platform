"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<"STUDENT" | "RECRUITER" | "ADMIN">("STUDENT");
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
        body: JSON.stringify({ email, password, requiredRole: role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign-in failed. Please try again.");
      } else {
        const userRole = data?.data?.user?.role;
        if (userRole === "ADMIN") {
          router.push("/admin");
        } else if (userRole === "RECRUITER") {
          router.push("/recruiter");
        } else {
          router.push("/dashboard");
        }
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
          <span className="welcome-pill"><Sparkles size={13} /> YOUR NEXT CHAPTER STARTS HERE</span>
          <h1>Big things happen<br />when you <em>show up.</em></h1>
          <p>
            {role === "ADMIN"
              ? "Oversee platform activity, manage registered accounts, and supervise system performance."
              : role === "RECRUITER"
              ? "Post job opportunities, review proctored applications, and discover verified engineering talent."
              : "Practice your craft. Prove your skills. Find the work you're made for."}
          </p>
          <div className="login-left-bottom">
            <div className="login-mini-stats">
              <div><b>01</b><span>{role === "ADMIN" ? "Users" : role === "RECRUITER" ? "Post" : "Practice"}</span></div>
              <div><b>02</b><span>{role === "ADMIN" ? "Companies" : role === "RECRUITER" ? "Evaluate" : "Compete"}</span></div>
              <div><b>03</b><span>{role === "ADMIN" ? "Platform" : role === "RECRUITER" ? "Hire" : "Get hired"}</span></div>
            </div>
            <span>
              {role === "ADMIN"
                ? "CLASHHIRE / ADMIN CONSOLE"
                : role === "RECRUITER"
                ? "CLASHHIRE / RECRUITER PORTAL"
                : "CLASHHIRE / CAREER, IN MOTION"}
            </span>
          </div>
        </div>
        <div className="login-decor login-decor-a">✳</div>
        <div className="login-decor login-decor-b">✦</div>
      </div>

      <div className="login-right">
        <Link href="/" className="back-home"><ArrowLeft size={15} /> Back to home</Link>
        <div className="login-form-wrap">
          <div className="level-selector" style={{ marginBottom: "1.5rem" }}>
            <Link
              href="/login/student"
              onClick={(e) => { e.preventDefault(); setRole("STUDENT"); setError(""); setNotice(""); }}
              className={role === "STUDENT" ? "active" : ""}
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}
            >
              Student
            </Link>
            <Link
              href="/login/recruiter"
              onClick={(e) => { e.preventDefault(); setRole("RECRUITER"); setError(""); setNotice(""); }}
              className={role === "RECRUITER" ? "active" : ""}
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}
            >
              Recruiter
            </Link>
            <Link
              href="/login/admin"
              onClick={(e) => { e.preventDefault(); setRole("ADMIN"); setError(""); setNotice(""); }}
              className={role === "ADMIN" ? "active" : ""}
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}
            >
              Admin
            </Link>
          </div>

          <div className="login-form-kicker">
            {role === "ADMIN" ? "ADMIN CONSOLE" : role === "RECRUITER" ? "RECRUITER PORTAL" : "STUDENT PORTAL"}
          </div>
          <h2>
            {role === "ADMIN" ? <>Admin<br /><em>sign in.</em></> : role === "RECRUITER" ? <>Recruiter<br /><em>sign in.</em></> : <>Good to have<br />you <em>back.</em></>}
          </h2>
          <p>
            {role === "ADMIN"
              ? "Sign in with administrator privileges to manage the platform."
              : role === "RECRUITER"
              ? "Sign in to manage your company jobs and talent pipeline."
              : "Sign in to pick up where you left off in your workspace."}
          </p>

          <form onSubmit={handleLogin}>
            <label htmlFor="email">
              {role === "ADMIN" ? "Admin email address" : role === "RECRUITER" ? "Work email address" : "Student email address"}
            </label>
            <div className="input-wrap">
              <Mail size={17} />
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={role === "ADMIN" ? "admin@example.com" : role === "RECRUITER" ? "recruiter@company.com" : "student@example.com"}
                required
                disabled={loading}
              />
            </div>
            <div className="password-label">
              <label htmlFor="password">Password</label>
              <Link href="/forgot-password">Forgot password?</Link>
            </div>
            <div className="input-wrap">
              <LockKeyhole size={17} />
              <input
                id="password"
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
              {loading
                ? "Signing in…"
                : role === "ADMIN"
                ? "Sign in as Admin"
                : role === "RECRUITER"
                ? "Sign in as Recruiter"
                : "Sign in as Student"} <ArrowRight size={16} />
            </button>
            {error && <div className="inline-notice" style={{ color: "var(--color-warning, #f97316)" }}>{error}</div>}
            {notice && <div className="inline-notice">{notice}</div>}
          </form>

          <div className="login-signup">
            {role === "ADMIN" ? (
              <span>Looking for student login? <Link href="/login/student">Student portal <ArrowRight size={14} /></Link></span>
            ) : role === "RECRUITER" ? (
              <span>Need a company account? <Link href="/register">Register company <ArrowRight size={14} /></Link></span>
            ) : (
              <span>New around here? <Link href="/register">Create student account <ArrowRight size={14} /></Link></span>
            )}
          </div>
          <div className="login-legal">
            By continuing, you agree to our <Link href="/">Terms</Link> and{" "}
            <Link href="/">Privacy Policy</Link>.
          </div>
        </div>
        <div className="login-right-footer">
          <span>© 2026 ClashHire</span>
          <span>Made for the next generation of talent ✳</span>
        </div>
      </div>
    </main>
  );
}

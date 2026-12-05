"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles, User } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"STUDENT" | "RECRUITER">("STUDENT");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Registration failed. Please try again.");
      } else {
        const userRole = data?.data?.user?.role || role;
        if (userRole === "RECRUITER") {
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
          <span className="welcome-pill"><Sparkles size={13} /> START YOUR JOURNEY HERE</span>
          <h1>The first step<br />is always <em>showing up.</em></h1>
          <p>Create your account and start building the skills that get you hired.</p>
          <div className="login-left-bottom">
            <div className="login-mini-stats">
              <div><b>01</b><span>Practice</span></div>
              <div><b>02</b><span>Compete</span></div>
              <div><b>03</b><span>Get hired</span></div>
            </div>
            <span>CLASHHIRE / CAREER, IN MOTION</span>
          </div>
        </div>
        <div className="login-decor login-decor-a">✳</div>
        <div className="login-decor login-decor-b">✦</div>
      </div>

      <div className="login-right">
        <Link href="/" className="back-home"><ArrowLeft size={15} /> Back to home</Link>
        <div className="login-form-wrap">
          <div className="login-form-kicker">CREATE ACCOUNT</div>
          <h2>Let's get you<br /><em>started.</em></h2>
          <p>Join thousands of builders on ClashHire.</p>

          <form onSubmit={handleRegister}>
            <label htmlFor="name">Full name</label>
            <div className="input-wrap">
              <User size={17} />
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                required
                minLength={2}
                disabled={loading}
              />
            </div>

            <label htmlFor="reg-email">Email address</label>
            <div className="input-wrap">
              <Mail size={17} />
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                disabled={loading}
              />
            </div>

            <div className="password-label">
              <label htmlFor="reg-password">Password</label>
            </div>
            <div className="input-wrap">
              <LockKeyhole size={17} />
              <input
                id="reg-password"
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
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

            <label className="field-label">I AM JOINING AS</label>
            <div className="level-selector" style={{ marginBottom: "1.5rem" }}>
              <button
                type="button"
                onClick={() => setRole("STUDENT")}
                className={role === "STUDENT" ? "active" : ""}
                disabled={loading}
              >
                Student / Candidate
              </button>
              <button
                type="button"
                onClick={() => setRole("RECRUITER")}
                className={role === "RECRUITER" ? "active" : ""}
                disabled={loading}
              >
                Recruiter / Company
              </button>
            </div>

            <button
              className="button button-dark button-full login-submit"
              type="submit"
              disabled={loading}
            >
              {loading ? "Creating account…" : "Create account"} <ArrowRight size={16} />
            </button>
            {error && (
              <div className="inline-notice" style={{ color: "var(--color-warning, #f97316)" }}>
                {error}
              </div>
            )}
          </form>

          <div className="login-signup">
            Already have an account?{" "}
            <Link href="/login">Sign in <ArrowRight size={14} /></Link>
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

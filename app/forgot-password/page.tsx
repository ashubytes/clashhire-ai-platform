"use client";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [devToken, setDevToken] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setMessage(""); setDevToken("");
    try {
      const response = await fetch("/api/auth/password-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not request a reset link.");
      setMessage(data.data.message); setDevToken(data.data.developmentToken || "");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not request a reset link."); }
  }
  return <main className="login-page"><section className="login-right" style={{ gridColumn: "1 / -1" }}><Link href="/login" className="back-home"><ArrowLeft size={15}/> Back to sign in</Link><div className="login-form-wrap"><div className="login-form-kicker">ACCOUNT RECOVERY</div><h2>Reset your<br/><em>password.</em></h2><p>Enter your account email and we’ll send a one-time reset link.</p><form onSubmit={submit}><label htmlFor="reset-email">Email address</label><div className="input-wrap"><Mail size={17}/><input id="reset-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"/></div><button className="button button-dark button-full login-submit">Send reset link</button>{error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}{devToken && <p>Development link: <Link href={`/reset-password?token=${encodeURIComponent(devToken)}`}>Continue to reset password</Link></p>}</form></div></section></main>;
}

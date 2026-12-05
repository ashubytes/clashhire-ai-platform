"use client";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  useEffect(() => { setToken(new URLSearchParams(window.location.search).get("token") || ""); }, []);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setMessage("");
    try {
      const response = await fetch("/api/auth/password-reset", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not reset password.");
      setMessage(data.data.message);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not reset password."); }
  }
  return <main className="login-page"><section className="login-right" style={{ gridColumn: "1 / -1" }}><Link href="/login" className="back-home"><ArrowLeft size={15}/> Back to sign in</Link><div className="login-form-wrap"><div className="login-form-kicker">ACCOUNT RECOVERY</div><h2>Choose a new<br/><em>password.</em></h2><form onSubmit={submit}><label htmlFor="new-password">New password</label><div className="input-wrap"><LockKeyhole size={17}/><input id="new-password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)}/></div><button className="button button-dark button-full login-submit" disabled={!token}>Update password</button>{error && <p role="alert">{error}</p>}{message && <p role="status">{message} <Link href="/login">Sign in</Link></p>}</form></div></section></main>;
}

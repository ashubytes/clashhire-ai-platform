"use client";
import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, RotateCcw } from "lucide-react";
import { Brand } from "@/components/brand";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[application error]", error);
  }, [error]);

  return (
    <main className="login-page" style={{ minHeight: "100vh" }}>
      <section className="login-right" style={{ gridColumn: "1 / -1", minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <div className="login-form-wrap" style={{ textAlign: "center", maxWidth: 480 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
            <Brand />
          </div>
          <div className="login-form-kicker" style={{ color: "#ef4444", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <AlertTriangle size={14} /> UNEXPECTED APPLICATION ERROR
          </div>
          <h2 style={{ margin: "14px 0" }}>Something didn't<br />go as <em>planned.</em></h2>
          <p style={{ margin: "0 auto 24px", color: "var(--color-muted, #71717a)" }}>
            An unexpected error occurred while processing this request. Our team has been notified.
          </p>

          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <button className="button button-dark" onClick={reset}>
              <RotateCcw size={15} /> Try again
            </button>
            <Link href="/dashboard" className="button button-outline">
              Return to overview <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

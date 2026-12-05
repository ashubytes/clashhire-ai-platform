import Link from "next/link";
import { ArrowLeft, ArrowRight, Compass } from "lucide-react";
import { Brand } from "@/components/brand";

export default function NotFoundPage() {
  return (
    <main className="login-page" style={{ minHeight: "100vh" }}>
      <section className="login-right" style={{ gridColumn: "1 / -1", minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <div className="login-form-wrap" style={{ textAlign: "center", maxWidth: 500 }}>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
            <Brand />
          </div>
          <div className="login-form-kicker" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Compass size={14} /> 404 / PAGE NOT FOUND
          </div>
          <h2 style={{ margin: "14px 0" }}>This page is off<br />the <em>arena.</em></h2>
          <p style={{ margin: "0 auto 24px", color: "var(--color-muted, #71717a)" }}>
            The URL you requested does not exist or has been relocated to another workspace.
          </p>

          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <Link href="/" className="button button-outline">
              <ArrowLeft size={15} /> Home
            </Link>
            <Link href="/dashboard" className="button button-dark">
              Enter workspace <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

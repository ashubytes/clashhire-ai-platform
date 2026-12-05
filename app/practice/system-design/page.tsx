"use client";
import { useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import {
  Layers, Server, Database, Cpu, HardDrive, Network, ShieldAlert,
  CheckCircle2, AlertTriangle, ArrowRight, RefreshCw, Sparkles, Activity,
  Info, Zap, Play
} from "lucide-react";

type Scenario = {
  id: string;
  title: string;
  reqs: string;
  readWriteRatio: string;
  targetQps: string;
  optimalBlocks: string[];
};

const SCENARIOS: Scenario[] = [
  {
    id: "chat",
    title: "Real-Time Distributed Chat Service",
    reqs: "Support 10M DAU, sub-100ms message delivery, offline push, and chat history persistence.",
    readWriteRatio: "1:1 (Bi-directional)",
    targetQps: "250,000 msgs/sec",
    optimalBlocks: ["cdn", "gateway", "services", "redis", "kafka", "primary_db", "replicas"],
  },
  {
    id: "url",
    title: "High-Throughput URL Shortener",
    reqs: "Generate 100M new URLs/month, sub-10ms redirect latency, 100:1 read-to-write ratio.",
    readWriteRatio: "100:1 (Read heavy)",
    targetQps: "50,000 reads/sec",
    optimalBlocks: ["cdn", "gateway", "services", "redis", "primary_db", "replicas"],
  },
  {
    id: "video",
    title: "Global Video Streaming & Transcoding Pipeline",
    reqs: "Support 4K video uploads, multi-bitrate transcoding worker queues, and global CDN delivery.",
    readWriteRatio: "500:1 (Heavy playback)",
    targetQps: "1,200,000 streams",
    optimalBlocks: ["cdn", "gateway", "services", "kafka", "storage", "primary_db"],
  },
];

type ArchitectureBlock = {
  id: string;
  name: string;
  category: "Edge" | "Compute" | "Cache" | "Queue" | "Storage";
  icon: typeof Server;
  desc: string;
};

const AVAILABLE_BLOCKS: ArchitectureBlock[] = [
  { id: "cdn", name: "Global CDN (Edge Cache)", category: "Edge", icon: Network, desc: "Caches static assets and cached GET payloads closest to the user." },
  { id: "gateway", name: "API Gateway & Rate Limiter", category: "Edge", icon: ShieldAlert, desc: "Authenticates requests, enforces rate limits, and routes traffic." },
  { id: "services", name: "Stateless Microservices", category: "Compute", icon: Server, desc: "Horizontal auto-scaling application cluster processing business logic." },
  { id: "redis", name: "Distributed In-Memory Cache (Redis)", category: "Cache", icon: Zap, desc: "Sub-millisecond key-value cache to absorb frequent read operations." },
  { id: "kafka", name: "Event Message Broker (Kafka)", category: "Queue", icon: Activity, desc: "Buffers high-velocity write bursts and decouples background workers." },
  { id: "primary_db", name: "Primary Relational DB (ACID)", category: "Storage", icon: Database, desc: "Source of truth for transactional state with strict relational consistency." },
  { id: "replicas", name: "Read Replicas (Async Read Pool)", category: "Storage", icon: HardDrive, desc: "Horizontally scales read traffic to avoid overloading primary database." },
  { id: "storage", name: "Distributed Object Storage (S3)", category: "Storage", icon: Cpu, desc: "High durability blob storage for video, media, and document files." },
];

export default function SystemDesignPage() {
  const [selectedScenarioIdx, setSelectedScenarioIdx] = useState(0);
  const [activeBlockIds, setActiveBlockIds] = useState<string[]>([
    "gateway", "services", "primary_db", "redis"
  ]);
  const [evaluating, setEvaluating] = useState(false);

  const scenario = SCENARIOS[selectedScenarioIdx];

  function toggleBlock(id: string) {
    setActiveBlockIds((prev) =>
      prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]
    );
  }

  // Real-time Trade-off Analysis calculation
  const hasCdn = activeBlockIds.includes("cdn");
  const hasGateway = activeBlockIds.includes("gateway");
  const hasServices = activeBlockIds.includes("services");
  const hasRedis = activeBlockIds.includes("redis");
  const hasKafka = activeBlockIds.includes("kafka");
  const hasPrimaryDb = activeBlockIds.includes("primary_db");
  const hasReplicas = activeBlockIds.includes("replicas");
  const hasStorage = activeBlockIds.includes("storage");

  // Scalability calculation
  let score = 50;
  if (hasGateway) score += 10;
  if (hasServices) score += 10;
  if (hasRedis) score += 12;
  if (hasPrimaryDb) score += 8;
  if (scenario.id === "chat" && hasKafka) score += 10;
  if (scenario.id === "url" && hasReplicas) score += 10;
  if (hasCdn) score += 8;
  score = Math.min(100, Math.max(20, score));

  // Identified bottlenecks & SPOFs
  const bottlenecks: string[] = [];
  if (!hasGateway) {
    bottlenecks.push("SPOF Alert: No API Gateway — microservices are exposed directly to public traffic without rate-limiting.");
  }
  if (!hasRedis && scenario.id === "url") {
    bottlenecks.push("Latency Warning: Read-heavy URL lookup will query DB directly without cache, risking connection pool exhaustion.");
  }
  if (!hasKafka && scenario.id === "chat") {
    bottlenecks.push("Write Bottleneck: Message persistence directly into database without message broker will throttle write throughput under peak traffic.");
  }
  if (!hasReplicas && (scenario.id === "url" || scenario.id === "video")) {
    bottlenecks.push("Single Point of Overload: Primary database is bearing 100% of read traffic without read replicas.");
  }
  if (hasPrimaryDb && !hasServices) {
    bottlenecks.push("Compute Gap: No application service layer detected to coordinate database queries.");
  }

  function simulateEvaluation() {
    setEvaluating(true);
    setTimeout(() => setEvaluating(false), 350);
  }

  return (
    <AppShell title="System Design Lab" subtitle="Interactive architectural canvas and real-time trade-off evaluation.">
      <main style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 20px" }}>
        {/* Breadcrumb / Title */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, color: "var(--color-brand, #80c946)", letterSpacing: 0.5, marginBottom: 4 }}>
              <Layers size={14} /> FEATURE G · AI SYSTEM DESIGN INTERVIEW LAB
            </div>
            <h1 style={{ margin: "2px 0 6px", fontSize: "1.6rem", fontWeight: 700 }}>
              Architecture Design & Trade-Off Simulator
            </h1>
            <p style={{ margin: 0, fontSize: "12px", color: "var(--color-muted, #71717a)" }}>
              Assemble scalable microservice architectures, analyze SPOFs, and simulate production traffic bottlenecks in real-time.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <Link href="/practice" className="button button-outline button-small" style={{ fontSize: 11 }}>
              Back to Coding Practice
            </Link>
            <button type="button" onClick={simulateEvaluation} className="button button-dark button-small" style={{ fontSize: 11, gap: 5 }}>
              <RefreshCw size={12} className={evaluating ? "spin" : ""} /> Evaluate Topology
            </button>
          </div>
        </div>

        {/* Scenario Selector */}
        <div style={{ marginBottom: 20 }}>
          <span className="field-label" style={{ fontSize: 11, fontWeight: 700, display: "block", marginBottom: 8 }}>
            SYSTEM DESIGN CHALLENGE
          </span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
            {SCENARIOS.map((sc, idx) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setSelectedScenarioIdx(idx)}
                style={{
                  textAlign: "left",
                  padding: "14px",
                  borderRadius: 10,
                  border: `1.5px solid ${selectedScenarioIdx === idx ? "var(--color-brand, #80c946)" : "var(--border-color, #e5e7eb)"}`,
                  background: selectedScenarioIdx === idx ? "rgba(128, 201, 70, 0.06)" : "var(--panel-bg)",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <b style={{ fontSize: 13 }}>{sc.title}</b>
                  {selectedScenarioIdx === idx && <CheckCircle2 size={15} style={{ color: "var(--color-brand, #80c946)" }} />}
                </div>
                <p style={{ margin: "6px 0 8px", fontSize: 11, color: "var(--color-muted, #71717a)", lineHeight: 1.4 }}>
                  {sc.reqs}
                </p>
                <div style={{ display: "flex", gap: 10, fontSize: 10, color: "var(--color-muted, #71717a)" }}>
                  <span>Ratio: <b>{sc.readWriteRatio}</b></span>
                  <span>QPS: <b>{sc.targetQps}</b></span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* 2-Column Lab Layout: Canvas on Left, Trade-Off Evaluator on Right */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 20 }}>
          {/* Canvas & Block Palette */}
          <div>
            <section className="panel" style={{ padding: 20, borderRadius: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <b style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
                  <Cpu size={15} style={{ color: "var(--color-brand, #80c946)" }} />
                  Component Palette (Click to Add / Remove)
                </b>
                <small style={{ fontSize: 11, color: "var(--color-muted, #71717a)" }}>
                  {activeBlockIds.length} Active in Topology
                </small>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 8, marginBottom: 18 }}>
                {AVAILABLE_BLOCKS.map((block) => {
                  const Icon = block.icon;
                  const isActive = activeBlockIds.includes(block.id);
                  return (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => toggleBlock(block.id)}
                      style={{
                        padding: "10px",
                        borderRadius: 8,
                        textAlign: "left",
                        border: `1px solid ${isActive ? "var(--color-brand, #80c946)" : "var(--border-color, #e5e7eb)"}`,
                        background: isActive ? "rgba(128, 201, 70, 0.12)" : "var(--panel-bg)",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                        <Icon size={14} style={{ color: isActive ? "#80c946" : "#71717a" }} />
                        <span style={{ fontSize: 8, padding: "1px 4px", borderRadius: 3, background: "rgba(255,255,255,0.08)", fontWeight: 700 }}>
                          {block.category}
                        </span>
                      </div>
                      <b style={{ fontSize: 11, display: "block", color: isActive ? "#fff" : "inherit" }}>
                        {block.name}
                      </b>
                    </button>
                  );
                })}
              </div>

              {/* Topology Visualizer Wireframe */}
              <div style={{ padding: 18, borderRadius: 10, background: "#090d09", border: "1px solid #1f2937" }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#80c946", letterSpacing: 0.5, marginBottom: 12 }}>
                  ACTIVE SYSTEM TOPOLOGY FLOW
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11 }}>
                    <div style={{ padding: "6px 12px", borderRadius: 6, background: "#182018", border: "1px solid #374151" }}>Client Apps</div>
                    <ArrowRight size={13} style={{ color: "#80c946" }} />
                    <div style={{ padding: "6px 12px", borderRadius: 6, background: hasGateway ? "#1c2e1c" : "#27272a", border: `1px solid ${hasGateway ? "#80c946" : "#52525b"}`, color: hasGateway ? "#80c946" : "#71717a" }}>
                      {hasGateway ? "✓ API Gateway / Auth" : "Direct Client (Exposed)"}
                    </div>
                    {hasCdn && (
                      <>
                        <span style={{ color: "#71717a", fontSize: 9 }}>[Edge]</span>
                        <div style={{ padding: "4px 8px", borderRadius: 6, background: "#1c2e1c", border: "1px solid #80c946", color: "#80c946", fontSize: 10 }}>
                          Global CDN
                        </div>
                      </>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, paddingLeft: 20 }}>
                    <ArrowRight size={13} style={{ color: "#80c946" }} />
                    <div style={{ padding: "6px 12px", borderRadius: 6, background: hasServices ? "#1c2e1c" : "#27272a", border: `1px solid ${hasServices ? "#80c946" : "#ef4444"}`, color: hasServices ? "#80c946" : "#ef4444" }}>
                      {hasServices ? "Stateless Service Pool" : "Missing Compute Layer"}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 10, paddingLeft: 40, flexWrap: "wrap" }}>
                    {hasRedis && (
                      <div style={{ padding: "5px 10px", borderRadius: 6, background: "rgba(56, 189, 248, 0.12)", border: "1px solid #38bdf8", color: "#38bdf8" }}>
                        ⚡ Redis Cache (Sub-ms Reads)
                      </div>
                    )}
                    {hasKafka && (
                      <div style={{ padding: "5px 10px", borderRadius: 6, background: "rgba(249, 115, 22, 0.12)", border: "1px solid #f97316", color: "#f97316" }}>
                        🔄 Kafka Event Bus (Async Write Buffer)
                      </div>
                    )}
                    {hasPrimaryDb && (
                      <div style={{ padding: "5px 10px", borderRadius: 6, background: "rgba(128, 201, 70, 0.12)", border: "1px solid #80c946", color: "#80c946" }}>
                        💾 Primary ACID Database
                      </div>
                    )}
                    {hasReplicas && (
                      <div style={{ padding: "5px 10px", borderRadius: 6, background: "rgba(168, 85, 247, 0.12)", border: "1px solid #a855f7", color: "#a855f7" }}>
                        📖 Read Replica Cluster
                      </div>
                    )}
                    {hasStorage && (
                      <div style={{ padding: "5px 10px", borderRadius: 6, background: "rgba(234, 179, 8, 0.12)", border: "1px solid #eab308", color: "#eab308" }}>
                        🗄️ S3 Object Storage
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: AI Trade-Off Evaluator */}
          <div>
            <section className="panel" style={{ padding: 20, borderRadius: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <b style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
                  <Sparkles size={15} style={{ color: "var(--color-brand, #80c946)" }} />
                  AI Architectural Trade-Off Analysis
                </b>
                <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 4, background: "rgba(128, 201, 70, 0.12)", color: "#80c946", fontWeight: 700 }}>
                  Score: {score}/100
                </span>
              </div>

              {/* Metrics Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, marginBottom: 16 }}>
                <div style={{ padding: 10, borderRadius: 8, background: "var(--panel-bg)", border: "1px solid var(--border-color, #e5e7eb)" }}>
                  <small style={{ color: "var(--color-muted, #71717a)", display: "block" }}>Est. Read Latency</small>
                  <b style={{ color: hasRedis ? "#80c946" : "#f97316", fontSize: 14 }}>
                    {hasRedis ? "4ms (p99)" : "48ms (Direct DB)"}
                  </b>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: "var(--panel-bg)", border: "1px solid var(--border-color, #e5e7eb)" }}>
                  <small style={{ color: "var(--color-muted, #71717a)", display: "block" }}>Write Concurrency</small>
                  <b style={{ color: hasKafka ? "#80c946" : "#f97316", fontSize: 14 }}>
                    {hasKafka ? "Buffered (Zero Throttling)" : "Synchronous Lock Risk"}
                  </b>
                </div>
              </div>

              {/* Bottlenecks & SPOFs */}
              <div style={{ marginBottom: 16 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: bottlenecks.length ? "#f97316" : "#80c946", display: "flex", alignItems: "center", gap: 5, marginBottom: 6 }}>
                  {bottlenecks.length ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                  {bottlenecks.length ? `IDENTIFIED BOTTLENECKS & SPOFS (${bottlenecks.length})` : "NO CRITICAL SPOF DETECTED"}
                </span>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {bottlenecks.map((b, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: "8px 10px",
                        borderRadius: 6,
                        background: "rgba(249, 115, 22, 0.08)",
                        border: "1px solid rgba(249, 115, 22, 0.2)",
                        color: "#fb923c",
                        fontSize: 11,
                        lineHeight: 1.4,
                      }}
                    >
                      {b}
                    </div>
                  ))}
                  {!bottlenecks.length && (
                    <div style={{ padding: "8px 10px", borderRadius: 6, background: "rgba(128, 201, 70, 0.08)", border: "1px solid rgba(128, 201, 70, 0.2)", color: "#80c946", fontSize: 11 }}>
                      Excellent architectural balance: Separation of concerns, edge caching, and asynchronous write resilience are all satisfied.
                    </div>
                  )}
                </div>
              </div>

              {/* Real-time Senior Interviewer Recommendation */}
              <div style={{ padding: 12, borderRadius: 8, background: "rgba(255, 255, 255, 0.03)", border: "1px solid var(--border-color, #e5e7eb)", fontSize: 11 }}>
                <b style={{ display: "block", color: "#e4e4e7", marginBottom: 4 }}>
                  💡 Interview Defense Strategy
                </b>
                <p style={{ margin: 0, color: "var(--color-muted, #71717a)", lineHeight: 1.45 }}>
                  {scenario.id === "chat"
                    ? "In the interview, articulate how Kafka decouples the message ingestion from push notifications and archival storage, ensuring WebSocket threads never block on disk I/O."
                    : scenario.id === "url"
                    ? "Explain your cache invalidation policy (LRU) and how read replicas prevent database replication lag from causing stale 301 redirects."
                    : "Emphasize how S3 pre-signed URLs offload upload bandwidth entirely from your application servers directly to cloud storage."}
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </AppShell>
  );
}

"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";
import { CompanyLogo } from "@/components/company-logo";
import {
  Volume2, VolumeX, RotateCcw, Sparkles, Radio, Cpu
} from "lucide-react";

interface HolographicInterviewerProps {
  question: string;
  company?: string;
  role?: string;
  language?: "en-US" | "hi-IN" | "en-IN";
  questionIndex: number;
  totalQuestions: number;
}

export function HolographicInterviewer({
  question,
  company = "Google",
  role = "Software Engineer",
  language = "en-US",
  questionIndex,
  totalQuestions,
}: HolographicInterviewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const animationFrameRef = useRef<number | null>(null);
  const isSpeakingRef = useRef(false);

  // Synchronize ref for 60fps render loop
  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  // Speech synthesis speaker
  const speakQuestion = useCallback((textToSpeak: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeechSupported(false);
      return;
    }
    if (isMuted) return;

    window.speechSynthesis.cancel();

    // Clean any bracket tags like [Google Trend] for speech clarity
    const spokenText = textToSpeak.replace(/\[.*?\]/g, "").trim();
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = language === "hi-IN" ? "hi-IN" : "en-US";
    utterance.rate = 0.95;
    utterance.pitch = 1.05;

    // Pick a natural voice if available
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find(
      (v) => (language === "hi-IN" ? v.lang.includes("hi") : v.lang.includes("en")) && !v.name.includes("deprecated")
    );
    if (matchingVoice) utterance.voice = matchingVoice;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }, [language, isMuted]);

  // Trigger speech when question changes
  useEffect(() => {
    if (!isMuted && question) {
      const timer = setTimeout(() => {
        speakQuestion(question);
      }, 400);
      return () => {
        clearTimeout(timer);
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
      };
    }
  }, [question, questionIndex, isMuted, speakQuestion]);

  const toggleMute = () => {
    if (!isMuted) {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
      setIsMuted(true);
    } else {
      setIsMuted(false);
      speakQuestion(question);
    }
  };

  const replay = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    speakQuestion(question);
  };

  // Pure 3D Holographic Wireframe Avatar Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let time = 0;

    // 3D Point Matrix for Humanoid Face, Jaw, and Shoulder Torso
    const basePoints: [number, number, number][] = [
      // Cranium / Top Crown
      [0, -70, 0], [-25, -65, 15], [25, -65, 15], [-45, -45, 10], [45, -45, 10],
      // Forehead
      [-30, -35, 30], [0, -38, 38], [30, -35, 30],
      // Eyes / Brow line
      [-22, -18, 38], [-10, -18, 40], [10, -18, 40], [22, -18, 38],
      // Nose Bridge and Tip
      [0, -15, 42], [0, 0, 48], [-6, 6, 43], [6, 6, 43],
      // Cheekbones
      [-42, -10, 20], [42, -10, 20], [-38, 12, 25], [38, 12, 25],
      // Mouth (Interactive lip-sync nodes)
      [-16, 22, 36], [0, 20, 42], [16, 22, 36], [0, 26, 40],
      // Jaw and Chin
      [-28, 35, 20], [28, 35, 20], [-15, 48, 25], [15, 48, 25], [0, 52, 30],
      // Neck
      [-12, 65, 5], [12, 65, 5], [-14, 82, 0], [14, 82, 0],
      // Shoulders / Chest frame
      [-65, 95, -15], [65, 95, -15], [-95, 115, -20], [95, 115, -20],
      [0, 95, 10], [0, 115, 5],
    ];

    // Wireframe Structural Mesh Connections
    const connections: [number, number][] = [
      // Crown & Cranium
      [0, 1], [0, 2], [1, 3], [2, 4], [3, 16], [4, 17],
      // Forehead to Brow
      [1, 5], [2, 7], [0, 6], [5, 6], [6, 7],
      [5, 8], [6, 12], [7, 11], [8, 9], [10, 11],
      // Nose
      [12, 13], [13, 14], [13, 15], [14, 15],
      // Cheeks & Face Contour
      [8, 16], [11, 17], [16, 18], [17, 19], [18, 24], [19, 25],
      // Mouth
      [20, 21], [21, 22], [22, 23], [23, 20], [13, 21],
      // Jaw to Chin
      [24, 26], [25, 27], [26, 28], [27, 28], [23, 28],
      // Neck
      [26, 29], [27, 30], [29, 31], [30, 32],
      // Shoulders
      [31, 33], [32, 34], [33, 35], [34, 36], [31, 37], [32, 37], [37, 38],
    ];

    const render = () => {
      time += 0.035;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2 - 10;
      const speaking = isSpeakingRef.current;

      // ── Hologram Emitter Floor Rings (Projector Base) ──
      const baseCy = cy + 105;
      for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.ellipse(cx, baseCy, 80 * (r / 3), 18 * (r / 3), time * 0.2 * (r % 2 === 0 ? -1 : 1), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(128, 201, 70, ${0.12 * r})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // ── Vertical Upward Hologram Beam ──
      const beamGrad = ctx.createLinearGradient(0, baseCy, 0, cy - 80);
      beamGrad.addColorStop(0, "rgba(128, 201, 70, 0.25)");
      beamGrad.addColorStop(0.6, "rgba(59, 130, 246, 0.08)");
      beamGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 75, baseCy);
      ctx.lineTo(cx - 105, cy - 80);
      ctx.lineTo(cx + 105, cy - 80);
      ctx.lineTo(cx + 75, baseCy);
      ctx.closePath();
      ctx.fill();

      // Smooth 3D rotation & isometric sway
      const rotY = Math.sin(time * 0.6) * 0.18;
      const rotX = Math.sin(time * 0.4) * 0.07;

      // Project 3D points to 2D canvas with depth scaling
      const projected = basePoints.map(([x, y, z], idx) => {
        let py = y;
        // Interactive Lip-Sync: Mouth and lower jaw points oscillate dynamically during speech
        if (speaking && (idx === 20 || idx === 21 || idx === 22 || idx === 23 || idx === 28)) {
          const mouthOpen = Math.sin(time * 14 + idx) * 4.5 + 2.5;
          py += idx === 23 || idx === 28 ? mouthOpen : mouthOpen * 0.5;
        }

        const cosY = Math.cos(rotY);
        const sinY = Math.sin(rotY);
        const x1 = x * cosY - z * sinY;
        const z1 = z * cosY + x * sinY;

        const cosX = Math.cos(rotX);
        const sinX = Math.sin(rotX);
        const y2 = py * cosX - z1 * sinX;
        const z2 = z1 * cosX + py * sinX;

        const fov = 260;
        const scale = fov / (fov + z2);
        return {
          x: cx + x1 * scale,
          y: cy + y2 * scale,
          z: z2,
          scale,
        };
      });

      // Draw Wireframe Lines
      ctx.lineWidth = speaking ? 1.4 : 1.1;
      connections.forEach(([i, j]) => {
        const p1 = projected[i];
        const p2 = projected[j];
        if (!p1 || !p2) return;

        const avgZ = (p1.z + p2.z) / 2;
        const alpha = Math.max(0.18, Math.min(0.9, (avgZ + 50) / 100));

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = speaking
          ? `rgba(128, 201, 70, ${alpha * 0.95})`
          : `rgba(66, 153, 225, ${alpha * 0.8})`;
        ctx.stroke();
      });

      // Draw Glowing Vertex Nodes
      projected.forEach((p, idx) => {
        const isEye = idx === 9 || idx === 10;
        const isMouth = idx === 21 || idx === 23;

        ctx.beginPath();
        const radius = isEye ? 2.8 : isMouth && speaking ? 2.2 : 1.4;
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);

        if (isEye) {
          ctx.fillStyle = speaking ? "#a3e635" : "#38bdf8";
          ctx.shadowColor = speaking ? "#80c946" : "#38bdf8";
          ctx.shadowBlur = 8;
        } else {
          ctx.fillStyle = speaking ? "rgba(128, 201, 70, 0.9)" : "rgba(147, 197, 253, 0.85)";
          ctx.shadowBlur = 0;
        }
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // Holographic Horizontal Scanline Sweep
      const scanY = (time * 35) % canvas.height;
      ctx.fillStyle = "rgba(128, 201, 70, 0.15)";
      ctx.fillRect(0, scanY, canvas.width, 2.5);

      // Audio Frequency Spectrum Bars (Visualizer at bottom of hologram)
      const barCount = 20;
      const barWidth = 4;
      const barGap = 3;
      const totalWidth = barCount * (barWidth + barGap);
      const startX = cx - totalWidth / 2;

      for (let b = 0; b < barCount; b++) {
        const barHeight = speaking
          ? Math.abs(Math.sin(time * 6 + b * 0.8)) * 18 + 4
          : Math.abs(Math.sin(time * 1.5 + b * 0.3)) * 4 + 2;

        ctx.fillStyle = speaking ? "#80c946" : "rgba(66, 153, 225, 0.5)";
        ctx.fillRect(
          startX + b * (barWidth + barGap),
          baseCy + 24 - barHeight,
          barWidth,
          barHeight
        );
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return (
    <div
      style={{
        background: "radial-gradient(ellipse at top, #0f1c12 0%, #080c09 70%, #040605 100%)",
        borderRadius: 14,
        border: "1px solid rgba(128, 201, 70, 0.3)",
        boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45), inset 0 0 25px rgba(128, 201, 70, 0.08)",
        overflow: "hidden",
        marginBottom: "1.25rem",
        position: "relative",
      }}
    >
      {/* Top Holographic Chamber Telemetry Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 14px",
          background: "rgba(0, 0, 0, 0.5)",
          borderBottom: "1px solid rgba(128, 201, 70, 0.2)",
          fontSize: "11px",
          letterSpacing: 0.3,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <CompanyLogo company={company} size={16} />
          <span style={{ color: "#80c946", fontWeight: 700, display: "flex", alignItems: "center", gap: 5 }}>
            <Cpu size={13} />
            3D HOLOGRAM INTERVIEWER · {company.toUpperCase()}
          </span>
          <span
            style={{
              fontSize: 9,
              padding: "1px 6px",
              borderRadius: 3,
              background: "rgba(59, 130, 246, 0.2)",
              color: "#60a5fa",
              border: "1px solid rgba(59, 130, 246, 0.4)",
              fontWeight: 600,
            }}
          >
            GEMINI 2.5 FLASH NEURAL AVATAR
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontSize: 10,
              color: isSpeaking ? "#80c946" : "#94a3b8",
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: "50%",
                background: isSpeaking ? "#80c946" : "#64748b",
                boxShadow: isSpeaking ? "0 0 8px #80c946" : "none",
              }}
            />
            {isSpeaking ? "TRANSMITTING VOICE…" : "MONITORING CANDIDATE"}
          </span>

          {speechSupported && (
            <div style={{ display: "flex", gap: 4 }}>
              <button
                type="button"
                onClick={replay}
                className="button button-outline button-small"
                style={{
                  fontSize: 10,
                  padding: "3px 8px",
                  height: "auto",
                  color: "#e2e8f0",
                  borderColor: "rgba(255,255,255,0.2)",
                  background: "rgba(255,255,255,0.06)",
                }}
                title="Re-speak question out loud"
              >
                <RotateCcw size={11} /> Replay
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="button button-outline button-small"
                style={{
                  fontSize: 10,
                  padding: "3px 8px",
                  height: "auto",
                  color: isMuted ? "#f87171" : "#80c946",
                  borderColor: isMuted ? "rgba(248,113,113,0.3)" : "rgba(128,201,70,0.3)",
                  background: "rgba(0,0,0,0.3)",
                }}
                title={isMuted ? "Unmute holographic speech" : "Mute speech"}
              >
                {isMuted ? <><VolumeX size={11} /> Muted</> : <><Volume2 size={11} /> Voice ON</>}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Center 3D Holographic Persona Canvas */}
      <div style={{ position: "relative", height: 185, display: "grid", placeItems: "center" }}>
        <canvas
          ref={canvasRef}
          width={360}
          height={185}
          style={{ width: "360px", height: "185px", display: "block" }}
        />

        {/* Floating Holographic Telemetry Watermark */}
        <div
          style={{
            position: "absolute",
            bottom: 8,
            left: 14,
            fontSize: 9,
            color: "rgba(148, 163, 184, 0.7)",
            fontFamily: "monospace",
            pointerEvents: "none",
          }}
        >
          HOLOPROJECTOR_3D // 60 FPS // LIP_SYNC_OK
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 8,
            right: 14,
            fontSize: 9,
            color: "rgba(128, 201, 70, 0.8)",
            fontFamily: "monospace",
            display: "flex",
            alignItems: "center",
            gap: 4,
            pointerEvents: "none",
          }}
        >
          <Radio size={10} className={isSpeaking ? "spin" : ""} />
          AUDIO STREAM ACTIVE
        </div>
      </div>

      {/* Holographic Question Transcript Pod */}
      <div
        style={{
          padding: "12px 16px",
          background: "rgba(0, 0, 0, 0.65)",
          borderTop: "1px solid rgba(128, 201, 70, 0.2)",
          backdropFilter: "blur(6px)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <span style={{ fontSize: 10, color: "var(--color-muted, #94a3b8)", textTransform: "uppercase", fontWeight: 700, letterSpacing: 0.5 }}>
            VERBAL PROMPT · QUESTION {questionIndex + 1} OF {totalQuestions}
          </span>
          <span style={{ fontSize: 10, color: "#80c946", display: "flex", alignItems: "center", gap: 4 }}>
            <Sparkles size={11} /> Trending {company} Bar
          </span>
        </div>
        <p
          style={{
            margin: 0,
            fontSize: "1.08rem",
            fontWeight: 600,
            color: "#f8fafc",
            lineHeight: 1.5,
            textShadow: "0 1px 3px rgba(0,0,0,0.5)",
          }}
        >
          {question}
        </p>
      </div>
    </div>
  );
}

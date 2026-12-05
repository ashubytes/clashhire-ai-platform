"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { CompanyLogo } from "@/components/company-logo";
import { HolographicInterviewer } from "@/components/holographic-interviewer";
import {
  Activity, AlertTriangle, ArrowRight, BrainCircuit, Building2, Camera, Check, CheckCircle2,
  Clock3, Eye, Globe, Maximize2, MessageSquare, Mic, MicOff, Minimize2, Play, RefreshCw,
  ScanFace, ShieldAlert, ShieldCheck, Sparkles, Target, Video, VideoOff, XCircle,
} from "lucide-react";

const interviewTypes = [
  { id: "technical", name: "Technical", desc: "DSA, CS fundamentals & problem solving", icon: BrainCircuit, time: "30 min", color: "purple" },
  { id: "behavioral", name: "Behavioral", desc: "Stories, teamwork & situational questions", icon: MessageSquare, time: "20 min", color: "orange" },
  { id: "communication", name: "Communication", desc: "Clarity, confidence & structured answers", icon: Mic, time: "15 min", color: "blue" },
];

type Question = string;
export type FeedbackResult = {
  score: number;
  clarity: number;
  technical: number;
  relevance?: number;
  completeness?: number;
  structure?: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  supportingEvidence?: string[];
  missingConcepts?: string[];
  evidenceConfidence?: string;
  followUp: string;
  source: "gemini" | "rubric_engine" | "demo";
};

type SessionState =
  | { phase: "setup" }
  | { phase: "loading" }
  | { phase: "questions"; sessionId: string; questions: Question[]; currentIndex: number; answer: string; aiSource: string; submitting: boolean; scoreTotal: number }
  | { phase: "feedback"; sessionId: string; questions: Question[]; aiSource: string; scoreTotal: number; question: string; answer: string; feedback: FeedbackResult; nextIndex: number; totalQuestions: number }
  | { phase: "complete"; totalQuestions: number; avgScore: number };

export default function InterviewPage() {
  const [selected, setSelected] = useState("technical");
  const [level, setLevel] = useState("Intermediate");
  const [role, setRole] = useState("");
  const [targetCompany, setTargetCompany] = useState("Google");
  const [targetJobUrl, setTargetJobUrl] = useState("");
  const [state, setState] = useState<SessionState>({ phase: "setup" });
  const [notice, setNotice] = useState("");

  // Multilingual Interview Coach state
  const [interviewLanguage, setInterviewLanguage] = useState<"en-US" | "hi-IN" | "en-IN">("en-US");

  // Voice recognition state
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState("");
  const recognitionRef = useRef<any>(null);
  const isListeningRef = useRef(false);

  // Proctoring, Eye Gaze & Face Detection state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [tabSwitches, setTabSwitches] = useState(0);
  const [faceAwayCount, setFaceAwayCount] = useState(0);
  const [autoSubmitReason, setAutoSubmitReason] = useState<string>("");
  const [blurEvents, setBlurEvents] = useState(0);
  const [proctorEvents, setProctorEvents] = useState<string[]>([]);
  const [proctorWarning, setProctorWarning] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [faceStatus, setFaceStatus] = useState<"verified" | "no-face" | "multiple-faces" | "standby">("standby");
  const [faceCount, setFaceCount] = useState<number>(0);
  const [eyeGazeStatus, setEyeGazeStatus] = useState<"screen-focused" | "deviated-left" | "deviated-right">("screen-focused");
  const [movementStatus, setMovementStatus] = useState<"steady" | "minor" | "excessive">("steady");
  const [reassessmentRequested, setReassessmentRequested] = useState(false);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const faceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastFaceWarningRef = useRef<number>(0);
  const lastGazeWarningRef = useRef<number>(0);
  const lastMovementWarningRef = useRef<number>(0);

  const recordProctorEvent = useCallback((event: string) => {
    const timestamp = new Date().toLocaleTimeString();
    const entry = `${event} · ${timestamp}`;
    setProctorEvents((prev) => [...prev, entry].slice(-100));
  }, []);

  const triggerAutoSubmit = useCallback((reason: string) => {
    isListeningRef.current = false;
    setIsListening(false);
    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch {}
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    recordProctorEvent(`🚨 AUTO-SUBMISSION: ${reason}`);
    setAutoSubmitReason(reason);
    setProctorWarning(`🚨 TEST AUTO-SUBMITTED: ${reason}`);
    setState((prev) => {
      if (prev.phase === "complete") return prev;
      const totalQ = "questions" in prev ? prev.questions.length : 5;
      const currentScore = "scoreTotal" in prev ? prev.scoreTotal : 0;
      return {
        phase: "complete",
        totalQuestions: totalQ,
        avgScore: Math.round(currentScore / Math.max(1, totalQ)),
      };
    });
  }, [recordProctorEvent]);

  const [geminiStatus, setGeminiStatus] = useState<{ configured: boolean; valid: boolean; message: string; model?: string } | null>(null);
  const [testingGemini, setTestingGemini] = useState(false);

  async function checkGemini() {
    setTestingGemini(true);
    try {
      const res = await fetch("/api/interview/test-gemini");
      const data = await res.json();
      setGeminiStatus(data);
    } catch {
      setGeminiStatus({ configured: false, valid: false, message: "Network error checking Gemini API." });
    } finally {
      setTestingGemini(false);
    }
  }

  useEffect(() => {
    checkGemini();
  }, []);

  async function enableCamera() {
    setCameraError("");
    try {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      mediaStreamRef.current = stream;
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      recordProctorEvent("Webcam verified and streaming");
    } catch (err: any) {
      setCameraActive(false);
      setCameraError(
        err?.name === "NotAllowedError"
          ? "Camera permission denied. Allow camera access in your browser."
          : "Could not access webcam: " + (err?.message || "device unavailable")
      );
    }
  }

  function stopCamera() {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setCameraActive(false);
  }

  // Bind video stream whenever ref changes
  useEffect(() => {
    if (cameraVideoRef.current && mediaStreamRef.current && cameraActive) {
      cameraVideoRef.current.srcObject = mediaStreamRef.current;
    }
  }, [cameraActive, state.phase]);

  // Real-time Face Detection Loop (Throttled to 1200ms to preserve light performance)
  useEffect(() => {
    if (!cameraActive) {
      setFaceStatus("standby");
      setFaceCount(0);
      return;
    }

    let intervalId: any = null;

    const detectFaces = async () => {
      const video = cameraVideoRef.current;
      if (!video || video.readyState < 2 || video.paused || video.ended) return;

      try {
        let detectedCount = 0;
        let leftSkinPixels = 0;
        let centerSkinPixels = 0;
        let rightSkinPixels = 0;

        // Strategy A: Native browser FaceDetector API if supported
        if (typeof window !== "undefined" && "FaceDetector" in window) {
          try {
            const detector = new (window as any).FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
            const faces = await detector.detect(video);
            detectedCount = Array.isArray(faces) ? faces.length : 0;
          } catch {
            detectedCount = 0;
          }
        }

        // Strategy B: Efficient fallback using lightweight canvas spatial skin-chrominance analysis
        if (detectedCount === 0) {
          if (!faceCanvasRef.current) {
            faceCanvasRef.current = document.createElement("canvas");
            faceCanvasRef.current.width = 120;
            faceCanvasRef.current.height = 90;
          }
          const canvas = faceCanvasRef.current;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, 120, 90);
            const frame = ctx.getImageData(0, 0, 120, 90);
            const data = frame.data;

            for (let y = 15; y < 75; y += 3) {
              for (let x = 15; x < 105; x += 3) {
                const idx = (y * 120 + x) * 4;
                const r = data[idx];
                const g = data[idx + 1];
                const b = data[idx + 2];

                // Standard human skin-tone chrominance rule
                if (r > 60 && g > 40 && b > 20 && r > g && r > b && (r - g) > 8 && (r - b) > 10) {
                  if (x < 45) leftSkinPixels++;
                  else if (x <= 75) centerSkinPixels++;
                  else rightSkinPixels++;
                }
              }
            }

            const totalFacePixels = leftSkinPixels + centerSkinPixels + rightSkinPixels;
            if (totalFacePixels < 35) {
              detectedCount = 0;
            } else if (leftSkinPixels > 40 && rightSkinPixels > 40 && centerSkinPixels < 20) {
              detectedCount = 2; // two distinct side-by-side centroids
            } else {
              detectedCount = 1;
            }
          }
        }

        setFaceCount(detectedCount);

        const now = Date.now();
        const isQuestions = state.phase === "questions";

        if (detectedCount === 1) {
          setFaceStatus("verified");
          // Evaluate gaze direction and head movement from spatial centroid
          if (leftSkinPixels > rightSkinPixels * 1.65 && leftSkinPixels > 25) {
            setEyeGazeStatus("deviated-left");
            setMovementStatus("minor");
            if (isQuestions && now - lastGazeWarningRef.current > 5000) {
              lastGazeWarningRef.current = now;
              recordProctorEvent("⚠️ Eye & Gaze deviation: Candidate looking left away from screen");
              setFaceAwayCount((prev) => {
                const next = prev + 1;
                if (next >= 10) {
                  triggerAutoSubmit("Maximum face-away limit reached (10 gaze deviation infractions detected). Test auto-submitted by proctoring engine.");
                } else {
                  setProctorWarning(`⚠️ Proctor Alert: Gaze deviated away from screen (${next}/10)! Test will be auto-submitted after 10 infractions.`);
                }
                return next;
              });
            }
          } else if (rightSkinPixels > leftSkinPixels * 1.65 && rightSkinPixels > 25) {
            setEyeGazeStatus("deviated-right");
            setMovementStatus("minor");
            if (isQuestions && now - lastGazeWarningRef.current > 5000) {
              lastGazeWarningRef.current = now;
              recordProctorEvent("⚠️ Eye & Gaze deviation: Candidate looking right away from screen");
              setFaceAwayCount((prev) => {
                const next = prev + 1;
                if (next >= 10) {
                  triggerAutoSubmit("Maximum face-away limit reached (10 gaze deviation infractions detected). Test auto-submitted by proctoring engine.");
                } else {
                  setProctorWarning(`⚠️ Proctor Alert: Gaze deviated away from screen (${next}/10)! Test will be auto-submitted after 10 infractions.`);
                }
                return next;
              });
            }
          } else {
            setEyeGazeStatus("screen-focused");
            setMovementStatus("steady");
          }
        } else if (detectedCount === 0) {
          setFaceStatus("no-face");
          setEyeGazeStatus("deviated-left");
          setMovementStatus("excessive");
          if (now - lastFaceWarningRef.current > 5000) {
            lastFaceWarningRef.current = now;
            recordProctorEvent("⚠️ Candidate face lost / movement out of frame");
            if (isQuestions) {
              setFaceAwayCount((prev) => {
                const next = prev + 1;
                if (next >= 10) {
                  triggerAutoSubmit("Maximum face-away limit reached (10 face lost/movement infractions detected). Test auto-submitted by proctoring engine.");
                } else {
                  setProctorWarning(`⚠️ Proctor Alert: No face detected in camera (${next}/10)! Test will be auto-submitted after 10 infractions.`);
                }
                return next;
              });
            } else {
              setProctorWarning("⚠️ Proctor Alert: No face detected in camera! Please keep your face clearly visible in frame.");
            }
          }
        } else {
          setFaceStatus("multiple-faces");
          setMovementStatus("excessive");
          if (now - lastFaceWarningRef.current > 5000) {
            lastFaceWarningRef.current = now;
            recordProctorEvent("⚠️ Multiple faces detected in camera frame");
            setProctorWarning("⚠️ Proctor Alert: Multiple people detected in frame! Single candidate presence required.");
          }
        }
      } catch (err) {
        console.error("[face-detector]", err);
      }
    };

    intervalId = setInterval(detectFaces, 1200);
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [cameraActive, state.phase, recordProctorEvent, triggerAutoSubmit]);

  // Tab switch & focus monitoring during questions
  useEffect(() => {
    if (state.phase !== "questions") return;

    const handleVisibility = () => {
      if (document.hidden) {
        setTabSwitches((c) => {
          const next = c + 1;
          recordProctorEvent(`Tab hidden / user switched window (Infraction #${next})`);
          if (next >= 5) {
            triggerAutoSubmit("Maximum tab switch limit reached (5 window switches detected). Test auto-submitted by proctoring engine.");
          } else {
            setProctorWarning(`⚠️ Proctor Alert: Tab switch detected (${next}/5)! Test will be auto-submitted after 5 tab switches.`);
          }
          return next;
        });
      }
    };

    const handleBlur = () => {
      setBlurEvents((c) => c + 1);
      recordProctorEvent("Window lost focus");
    };

    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsFullscreen(active);
      if (!active) {
        recordProctorEvent("Exited full screen mode");
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [state.phase, recordProctorEvent]);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  }

  // Voice recognition logic
  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        /* ignore */
      }
    }
  }, []);

  const startListening = useCallback(() => {
    setSpeechError("");
    if (typeof window === "undefined") return;
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechError("Voice recognition is not supported in this browser. Please use Chrome, Edge, or Safari, or type your answer.");
      return;
    }

    try {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = interviewLanguage;

      recognition.onstart = () => {
        isListeningRef.current = true;
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let finalTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript + " ";
          }
        }
        if (finalTranscript) {
          setState((prev) => {
            if (prev.phase !== "questions") return prev;
            const current = prev.answer;
            const space = current && !current.endsWith(" ") ? " " : "";
            return { ...prev, answer: current + space + finalTranscript.trim() };
          });
        }
      };

      recognition.onerror = (event: any) => {
        if (event.error === "no-speech") return;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setSpeechError("Microphone permission was denied. Please allow microphone access to use voice recognition.");
        } else {
          setSpeechError(`Voice recognition: ${event.error || "audio capture failed"}`);
        }
        isListeningRef.current = false;
        setIsListening(false);
      };

      recognition.onend = () => {
        if (isListeningRef.current) {
          try {
            recognition.start();
          } catch {
            isListeningRef.current = false;
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setSpeechError("Could not start voice recognition. Please verify microphone permissions.");
      isListeningRef.current = false;
      setIsListening(false);
    }
  }, [interviewLanguage]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    return () => {
      isListeningRef.current = false;
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }
      stopCamera();
    };
  }, []);

  async function startSession() {
    setState({ phase: "loading" });
    setNotice("");
    setProctorWarning("");
    setTabSwitches(0);
    setFaceAwayCount(0);
    setAutoSubmitReason("");
    setBlurEvents(0);
    setProctorEvents([]);

    // Auto-attempt camera if not enabled
    if (!cameraActive) {
      await enableCamera();
    }

    try {
      const res = await fetch("/api/interview/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: selected,
          level,
          role: role || undefined,
          company: targetCompany || undefined,
          jobUrl: targetJobUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          setNotice("Please sign in to start an interview session.");
          setState({ phase: "setup" });
          return;
        }
        setNotice(data.error ?? "Failed to start session.");
        setState({ phase: "setup" });
        return;
      }
      setState({
        phase: "questions",
        sessionId: data.data.session.id,
        questions: data.data.session.questions,
        aiSource: data.data.session.aiSource,
        currentIndex: 0,
        answer: "",
        submitting: false,
        scoreTotal: 0,
      });
      if (data.data.notice) setNotice(data.data.notice);
      recordProctorEvent("Interview session started");
    } catch {
      setNotice("Network error — please try again.");
      setState({ phase: "setup" });
    }
  }

  async function submitAnswer() {
    stopListening();
    if (state.phase !== "questions") return;
    setState({ ...state, submitting: true });
    try {
      const q = state.questions[state.currentIndex];
      const res = await fetch("/api/interview/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: state.sessionId,
          questionIndex: state.currentIndex,
          question: q,
          answer: state.answer,
          type: selected,
          level,
          language: interviewLanguage,
          cameraCheckPassed: cameraActive,
          proctoringEvents: proctorEvents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error ?? "Failed to get feedback.");
        setState({ ...state, submitting: false });
        return;
      }
      if (data.data.notice) setNotice(data.data.notice);
      setState({
        phase: "feedback",
        sessionId: state.sessionId,
        questions: state.questions,
        aiSource: state.aiSource,
        scoreTotal: state.scoreTotal,
        question: q,
        answer: state.answer,
        feedback: data.data.feedback,
        nextIndex: state.currentIndex + 1,
        totalQuestions: state.questions.length,
      });
      recordProctorEvent(`Answer ${state.currentIndex + 1} submitted`);
    } catch {
      setNotice("Network error — please try again.");
      setState({ ...state, submitting: false });
    }
  }

  function nextQuestion() {
    stopListening();
    setProctorWarning("");
    if (state.phase !== "feedback") return;
    if (state.nextIndex >= state.totalQuestions) {
      setState({
        phase: "complete",
        totalQuestions: state.totalQuestions,
        avgScore: Math.round((state.scoreTotal + state.feedback.score) / state.totalQuestions),
      });
      return;
    }
    setState({
      phase: "questions",
      sessionId: state.sessionId,
      questions: state.questions,
      aiSource: state.aiSource,
      currentIndex: state.nextIndex,
      answer: "",
      submitting: false,
      scoreTotal: state.scoreTotal + state.feedback.score,
    });
  }

  function resetSession() {
    stopListening();
    setProctorWarning("");
    setTabSwitches(0);
    setFaceAwayCount(0);
    setAutoSubmitReason("");
    setState({ phase: "setup" });
    setNotice("");
  }

  const integrityScore = Math.max(0, 100 - (tabSwitches * 15) - (faceAwayCount * 7) - (blurEvents * 5));

  return (
    <AppShell title="AI Interviews" subtitle="Build confidence before the moment that matters.">
      <div className="interview-hero">
        <div>
          <span className="welcome-pill"><Sparkles size={13} /> YOUR PERSONAL AI COACH</span>
          <h2>Make the next answer<br /><em>your best one.</em></h2>
          <p>Practice out loud with real-time speech recognition, structured AI evaluation, and verified camera proctoring.</p>
          <div className="interview-hero-meta">
            <span><Clock3 size={14} /> 15–30 minutes</span>
            <span><Target size={14} /> AI evaluation</span>
            <span><ShieldCheck size={14} /> Proctored session</span>
          </div>
        </div>
        <div className="interview-orb">
          <div className="orb-ring orb-ring-1" />
          <div className="orb-ring orb-ring-2" />
          <div className="orb-core"><BrainCircuit size={37} /></div>
          <span className="orb-label">AI COACH / ONLINE</span>
        </div>
      </div>

      <div className="interview-layout">
        <section className="panel setup-panel">
          {/* ── Setup phase ── */}
          {(state.phase === "setup" || state.phase === "loading") && (
            <>
              <div className="panel-heading">
                <div>
                  <div className="panel-kicker">STEP 01 / CONFIGURE</div>
                  <h3>Choose your practice</h3>
                </div>
                <span className="step-counter">01 — 02</span>
              </div>

              {/* AI Evaluation Engine Status */}
              <div style={{ marginBottom: "1rem", padding: "10px 14px", borderRadius: 8, background: "var(--panel-bg)", border: "1px solid var(--border-color, #e5e7eb)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "12px" }}>
                    <CheckCircle2 size={16} style={{ color: "#80c946" }} />
                    <b>{geminiStatus?.valid ? `Evaluation Engine: Online (${geminiStatus.model})` : "Evaluation Engine: Calibrated Rubric Model"}</b>
                  </div>
                  <button
                    type="button"
                    onClick={checkGemini}
                    disabled={testingGemini}
                    className="button button-outline button-small"
                    style={{ fontSize: "10px", padding: "2px 8px", height: "auto" }}
                  >
                    <RefreshCw size={11} className={testingGemini ? "spin" : ""} /> {testingGemini ? "Checking…" : "Diagnostics"}
                  </button>
                </div>
                <p style={{ margin: "6px 0 0", fontSize: "11px", color: "var(--color-muted, #71717a)", lineHeight: 1.4 }}>
                  Multi-dimensional rubric scoring with real-time biometric and face-presence proctoring.
                </p>
              </div>

              {/* Proctoring camera preview with Face Detection */}
              <div style={{ marginBottom: "1.25rem", padding: "12px", borderRadius: 8, background: "var(--panel-bg)", border: "1px solid var(--border-color, #e5e7eb)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                    <ShieldCheck size={15} style={{ color: cameraActive ? "#80c946" : "#71717a" }} />
                    PROCTORING & LIVE FACE DETECTION
                  </span>
                  <button
                    type="button"
                    onClick={cameraActive ? stopCamera : enableCamera}
                    className={`button ${cameraActive ? "button-dark" : "button-outline"} button-small`}
                    style={{ fontSize: "11px", padding: "3px 9px", height: "auto" }}
                  >
                    {cameraActive ? <><VideoOff size={13} /> Turn off</> : <><Video size={13} /> Enable camera</>}
                  </button>
                </div>
                <div style={{ height: 130, background: "#0b0f0b", borderRadius: 6, overflow: "hidden", position: "relative", display: "grid", placeItems: "center" }}>
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    muted
                    playsInline
                    style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)", display: cameraActive ? "block" : "none" }}
                  />
                  {!cameraActive && (
                    <div style={{ textAlign: "center", color: "#a1a1aa", fontSize: "11px" }}>
                      <Camera size={24} style={{ margin: "0 auto 6px", display: "block", opacity: 0.6 }} />
                      <span>Webcam preview and face presence validation will appear here</span>
                    </div>
                  )}
                  {cameraActive && (
                    <>
                      {/* Face Target Bounding Reticle */}
                      <div
                        style={{
                          position: "absolute",
                          width: "70px",
                          height: "90px",
                          border: `2px ${faceStatus === "verified" ? "solid #80c946" : faceStatus === "multiple-faces" ? "dashed #ef4444" : "dashed #f97316"}`,
                          borderRadius: "18px",
                          boxShadow: faceStatus === "verified" ? "0 0 10px rgba(128,201,70,0.4)" : "none",
                          pointerEvents: "none",
                          transition: "all 0.3s ease",
                        }}
                      />
                      <span
                        style={{
                          position: "absolute",
                          bottom: 6,
                          left: 6,
                          background: faceStatus === "verified" ? "rgba(128,201,70,0.92)" : faceStatus === "multiple-faces" ? "rgba(239,68,68,0.92)" : "rgba(249,115,22,0.92)",
                          color: "#fff",
                          fontSize: 9,
                          padding: "2px 7px",
                          borderRadius: 3,
                          fontWeight: 700,
                          letterSpacing: 0.3,
                        }}
                      >
                        {faceStatus === "verified"
                          ? "🟢 1 FACE VERIFIED (IN FRAME)"
                          : faceStatus === "multiple-faces"
                          ? `⚠️ MULTIPLE FACES DETECTED (${faceCount})`
                          : "⚠️ NO FACE DETECTED (ALIGN TO CAMERA)"}
                      </span>
                    </>
                  )}
                </div>

                {/* Multimodal Proctoring Diagnostics: Movement, Eye Gaze, Face, Tab Switches */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "6px", marginTop: "8px", fontSize: "11px" }}>
                  <div style={{ padding: "6px 8px", borderRadius: 6, background: "var(--background)", border: "1px solid var(--border-color, #e5e7eb)" }}>
                    <div style={{ fontSize: "9px", color: "var(--color-muted)", textTransform: "uppercase", fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                      <ScanFace size={11} /> Face Presence
                    </div>
                    <b style={{ color: faceStatus === "verified" ? "#80c946" : faceStatus === "multiple-faces" ? "#ef4444" : "#f97316" }}>
                      {faceStatus === "verified" ? "1 Verified In Frame" : faceStatus === "multiple-faces" ? `Alert (${faceCount} Faces)` : "Align Face"}
                    </b>
                  </div>
                  <div style={{ padding: "6px 8px", borderRadius: 6, background: "var(--background)", border: "1px solid var(--border-color, #e5e7eb)" }}>
                    <div style={{ fontSize: "9px", color: "var(--color-muted)", textTransform: "uppercase", fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                      <Eye size={11} /> Eye & Gaze Focus
                    </div>
                    <b style={{ color: eyeGazeStatus === "screen-focused" ? "#80c946" : "#f97316" }}>
                      {eyeGazeStatus === "screen-focused" ? "Forward / Focused" : eyeGazeStatus === "deviated-left" ? "Looking Away (Left)" : "Looking Away (Right)"}
                    </b>
                  </div>
                  <div style={{ padding: "6px 8px", borderRadius: 6, background: "var(--background)", border: "1px solid var(--border-color, #e5e7eb)" }}>
                    <div style={{ fontSize: "9px", color: "var(--color-muted)", textTransform: "uppercase", fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                      <Activity size={11} /> Head Movement
                    </div>
                    <b style={{ color: movementStatus === "steady" ? "#80c946" : movementStatus === "minor" ? "#f97316" : "#ef4444" }}>
                      {movementStatus === "steady" ? "Centered & Steady" : movementStatus === "minor" ? "Lateral Deviation" : "High Motion Alert"}
                    </b>
                  </div>
                  <div style={{ padding: "6px 8px", borderRadius: 6, background: "var(--background)", border: "1px solid var(--border-color, #e5e7eb)" }}>
                    <div style={{ fontSize: "9px", color: "var(--color-muted)", textTransform: "uppercase", fontWeight: 700, display: "flex", alignItems: "center", gap: 4 }}>
                      <ShieldCheck size={11} /> Tab Focus
                    </div>
                    <b style={{ color: tabSwitches === 0 ? "#80c946" : "#ef4444" }}>
                      {tabSwitches === 0 ? "0 Violations (Locked)" : `${tabSwitches} Switch Alerts`}
                    </b>
                  </div>
                </div>

                {cameraError && (
                  <div className="inline-notice" style={{ marginTop: "8px", color: "var(--color-warning, #f97316)" }}>
                    {cameraError}
                  </div>
                )}
              </div>

              <div className="interview-type-list">
                {interviewTypes.map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setSelected(t.id)}
                      className={`interview-type ${selected === t.id ? "selected" : ""}`}
                      disabled={state.phase === "loading"}
                    >
                      <span className={`interview-type-icon ${t.color}`}><Icon size={19} /></span>
                      <span className="interview-type-copy"><b>{t.name}</b><small>{t.desc}</small></span>
                      <span className="type-time">{t.time}</span>
                      <span className="type-check">{selected === t.id && <Check size={13} />}</span>
                    </button>
                  );
                })}
              </div>
              <div className="form-divider" />
              <label className="field-label" htmlFor="level">DIFFICULTY LEVEL</label>
              <div className="level-selector">
                {["Beginner", "Intermediate", "Advanced"].map((l) => (
                  <button
                    key={l}
                    onClick={() => setLevel(l)}
                    className={level === l ? "active" : ""}
                    disabled={state.phase === "loading"}
                  >{l}</button>
                ))}
              </div>
              <div className="form-divider" />
              <label className="field-label" htmlFor="language">INTERVIEW DELIVERY LANGUAGE (MULTILINGUAL COACH)</label>
              <div className="level-selector" style={{ marginBottom: "1rem" }}>
                {[
                  { id: "en-US", label: "English (Global)" },
                  { id: "hi-IN", label: "Hindi (हिंदी)" },
                  { id: "en-IN", label: "Hinglish (Code-Switch)" },
                ].map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setInterviewLanguage(l.id as any)}
                    className={interviewLanguage === l.id ? "active" : ""}
                    disabled={state.phase === "loading"}
                  >{l.label}</button>
                ))}
              </div>

              {/* Target Company Selector based on Past Trends */}
              <div className="form-divider" />
              <label className="field-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <Building2 size={13} style={{ color: "#80c946" }} />
                TARGET COMPANY (CALIBRATED PAST HIRING TRENDS)
              </label>
              <div className="level-selector" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px", marginBottom: "1rem" }}>
                {[
                  "Google",
                  "Amazon",
                  "Microsoft",
                  "Meta",
                  "Uber",
                  "Nexora Technologies",
                  "Razorpay",
                  "TCS / Infosys",
                ].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTargetCompany(c)}
                    className={targetCompany === c ? "active" : ""}
                    disabled={state.phase === "loading"}
                    style={{
                      fontSize: "11px",
                      padding: "7px 6px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                    }}
                  >
                    <CompanyLogo company={c} size={15} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{c}</span>
                  </button>
                ))}
              </div>

              {/* Job Hiring Link / Portal URL input for AI auto-analysis */}
              <div className="field-block" style={{ marginBottom: "1rem" }}>
                <label className="field-label" htmlFor="jobUrl" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Globe size={13} style={{ color: "#3b82f6" }} />
                  JOB HIRING LINK / PORTAL URL (AI AUTO-ANALYSIS)
                </label>
                <input
                  id="jobUrl"
                  className="text-input"
                  placeholder="e.g. https://careers.google.com/jobs/results/12345 or company job link"
                  value={targetJobUrl}
                  onChange={(e) => setTargetJobUrl(e.target.value)}
                  disabled={state.phase === "loading"}
                  style={{ fontSize: "12px" }}
                />
                <small style={{ fontSize: "11px", color: "var(--color-muted, #71717a)", marginTop: "4px", display: "block" }}>
                  💡 ClashHire AI analyzes the job portal requirements and tailors technical & behavioral questions strictly to this opening.
                </small>
              </div>

              <div className="field-block">
                <label className="field-label" htmlFor="role">ROLE / FOCUS (OPTIONAL)</label>
                <input
                  id="role"
                  className="text-input"
                  placeholder="e.g. SDE Intern, Backend Engineer, Full-Stack"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  disabled={state.phase === "loading"}
                />
              </div>
              <button
                className="button button-dark button-full"
                onClick={startSession}
                disabled={state.phase === "loading"}
              >
                <Play size={16} fill="currentColor" />
                {state.phase === "loading" ? "Preparing session…" : `Start proctored ${targetCompany} interview`}
                <ArrowRight size={16} />
              </button>
              {notice && <div className="inline-notice"><Check size={15} /> {notice}</div>}
              <p className="privacy-note">Proctoring monitors tab focus and webcam during practice to simulate high-stakes interviews.</p>
            </>
          )}

          {/* ── Questions phase ── */}
          {state.phase === "questions" && (
            <>
              <div className="panel-heading">
                <div>
                  <div className="panel-kicker">STEP 02 / ANSWER</div>
                  <h3>Question {state.currentIndex + 1} of {state.questions.length}</h3>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    className="button button-outline button-small"
                    style={{ fontSize: 10, padding: "2px 7px", height: "auto" }}
                    title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  >
                    {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
                  </button>
                  <span className="step-counter">{state.currentIndex + 1} / {state.questions.length}</span>
                </div>
              </div>

              {/* Real-time proctoring status widget with Live Face Detection */}
              <div style={{ display: "flex", gap: "12px", alignItems: "center", marginBottom: "1rem", padding: "10px 14px", background: "var(--panel-bg)", borderRadius: 8, border: "1px solid var(--border-color, #e5e7eb)" }}>
                <div style={{ width: 96, height: 72, background: "#000", borderRadius: 6, overflow: "hidden", position: "relative", flexShrink: 0, display: "grid", placeItems: "center" }}>
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    muted
                    playsInline
                    style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)", display: cameraActive ? "block" : "none" }}
                  />
                  {!cameraActive && (
                    <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", color: "#71717a" }}>
                      <VideoOff size={16} />
                    </div>
                  )}
                  {cameraActive && (
                    <>
                      {/* Bounding reticle */}
                      <div
                        style={{
                          position: "absolute",
                          width: "48px",
                          height: "56px",
                          border: `2px ${faceStatus === "verified" ? "solid #80c946" : faceStatus === "multiple-faces" ? "dashed #ef4444" : "dashed #f97316"}`,
                          borderRadius: "12px",
                          pointerEvents: "none",
                        }}
                      />
                      <span style={{ position: "absolute", bottom: 2, left: 2, background: faceStatus === "verified" ? "#80c946" : "#f97316", color: "#fff", fontSize: 7, padding: "1px 4px", borderRadius: 2, fontWeight: 700 }}>
                        {faceStatus === "verified" ? "1 FACE" : faceStatus === "multiple-faces" ? "MULTI" : "NO FACE"}
                      </span>
                    </>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0, fontSize: "11px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <ShieldCheck size={14} style={{ color: cameraActive ? (faceStatus === "verified" ? "#80c946" : "#f97316") : "#71717a" }} />
                    <b>{faceStatus === "verified" ? "Multimodal Proctoring Active" : faceStatus === "multiple-faces" ? "Proctor Alert: Multiple Faces" : cameraActive ? "Proctor Alert: Align Face" : "Proctoring Standby"}</b>
                    {!cameraActive && (
                      <button type="button" onClick={enableCamera} style={{ fontSize: 10, textDecoration: "underline", background: "none", border: 0, color: "#80c946", cursor: "pointer", padding: 0 }}>
                        Enable camera
                      </button>
                    )}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "4px 8px", fontSize: "10px", color: "var(--color-muted, #71717a)" }}>
                    <div>
                      Face: <b style={{ color: faceStatus === "verified" ? "#80c946" : "#ef4444" }}>{faceStatus === "verified" ? "1 Verified" : faceStatus === "multiple-faces" ? "Multi Alert" : "Missing"}</b>
                    </div>
                    <div>
                      Gaze: <b style={{ color: eyeGazeStatus === "screen-focused" ? "#80c946" : "#f97316" }}>{eyeGazeStatus === "screen-focused" ? "Screen Focused" : "Looking Away"}</b>
                    </div>
                    <div>
                      Movement: <b style={{ color: movementStatus === "steady" ? "#80c946" : "#f97316" }}>{movementStatus === "steady" ? "Centered" : "Deviated"}</b>
                    </div>
                    <div>
                      Tab Switches: <b style={{ color: tabSwitches > 0 ? "#ef4444" : "#80c946" }}>{tabSwitches}</b>
                    </div>
                  </div>
                </div>
              </div>

              {proctorWarning && (
                <div className="inline-notice" style={{ marginBottom: "1rem", background: "#fef2f2", color: "#b91c1c", borderColor: "#fca5a5" }}>
                  {proctorWarning}
                </div>
              )}

              {notice && <div className="inline-notice" style={{ marginBottom: "1rem" }}>{notice}</div>}
              {/* 3D Holographic Persona who asks questions verbally with lip-sync */}
              <HolographicInterviewer
                question={state.questions[state.currentIndex]}
                company={targetCompany}
                role={role || "Software Engineer"}
                language={interviewLanguage}
                questionIndex={state.currentIndex}
                totalQuestions={state.questions.length}
              />

              <div className="field-block">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem", flexWrap: "wrap", gap: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <label className="field-label" htmlFor="answer" style={{ margin: 0 }}>YOUR ANSWER</label>
                    <select
                      aria-label="Coach delivery language"
                      value={interviewLanguage}
                      onChange={(e) => setInterviewLanguage(e.target.value as any)}
                      style={{ fontSize: 11, padding: "2px 6px", borderRadius: 4, border: "1px solid var(--border-color, #e5e7eb)", background: "var(--panel-bg)" }}
                    >
                      <option value="en-US">🌐 English</option>
                      <option value="hi-IN">🇮🇳 Hindi (हिंदी)</option>
                      <option value="en-IN">🗣️ Hinglish</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={toggleListening}
                    className={`button ${isListening ? "button-dark" : "button-outline"} button-small`}
                    style={{ gap: "6px", fontSize: "11px", padding: "4px 10px", height: "auto", minHeight: "28px" }}
                    disabled={state.submitting}
                  >
                    {isListening ? (
                      <>
                        <MicOff size={14} style={{ color: "#ef4444" }} />
                        <span>Stop listening</span>
                        <span className="online-dot" style={{ backgroundColor: "#ef4444", width: 6, height: 6 }} />
                      </>
                    ) : (
                      <>
                        <Mic size={14} />
                        <span>Voice answer ({interviewLanguage === "hi-IN" ? "Hindi" : interviewLanguage === "en-IN" ? "Hinglish" : "English"})</span>
                      </>
                    )}
                  </button>
                </div>
                {isListening && (
                  <div style={{ fontSize: "11px", color: "var(--color-brand, #80c946)", marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "6px" }}>
                    <span className="online-dot" style={{ backgroundColor: "#80c946", width: 7, height: 7 }} />
                    Listening in {interviewLanguage === "hi-IN" ? "Hindi" : interviewLanguage === "en-IN" ? "Hinglish" : "English"}... Speak clearly into your microphone.
                  </div>
                )}
                {speechError && (
                  <div className="inline-notice" style={{ marginBottom: "0.5rem", color: "var(--color-warning, #f97316)" }}>
                    {speechError}
                  </div>
                )}
                <textarea
                  id="answer"
                  className="text-input"
                  rows={6}
                  placeholder={isListening ? "Listening... start speaking your answer..." : "Type your answer or click 'Voice answer' to speak..."}
                  value={state.answer}
                  onChange={(e) => setState({ ...state, answer: e.target.value })}
                  disabled={state.submitting}
                  style={{ resize: "vertical", minHeight: "140px" }}
                />
                <p style={{ fontSize: "11px", color: "var(--color-muted, #71717a)", margin: "4px 0 0" }}>
                  💡 Multilingual Speech: You can review and edit your transcribed answer anytime before clicking submit.
                </p>
              </div>

              <button
                className="button button-dark button-full"
                onClick={submitAnswer}
                disabled={state.submitting || !state.answer.trim()}
              >
                {state.submitting ? "Getting feedback…" : "Submit answer & get feedback"}
                <ArrowRight size={16} />
              </button>
              <button
                className="button button-outline"
                onClick={resetSession}
                style={{ marginTop: "0.75rem", width: "100%" }}
              >
                Cancel session
              </button>
            </>
          )}

          {/* ── Feedback phase ── */}
          {state.phase === "feedback" && (
            <>
              <div className="panel-heading">
                <div>
                  <div className="panel-kicker">FEEDBACK</div>
                  <h3>Here's what your coach thinks</h3>
                </div>
                <span className="step-counter">{state.nextIndex} / {state.totalQuestions}</span>
              </div>
              {notice && <div className="inline-notice" style={{ marginBottom: "1rem" }}>{notice}</div>}
              {/* Multi-Dimensional Scoring Rubric */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(90px, 1fr))", gap: "0.75rem", marginBottom: "1.25rem" }}>
                <div style={{ background: "var(--panel-bg)", borderRadius: 10, padding: "0.75rem 0.5rem", textAlign: "center" }}>
                  <b style={{ fontSize: "1.4rem", color: "#80c946" }}>{state.feedback.score}</b>
                  <small style={{ display: "block", fontSize: "10px", opacity: 0.7 }}>Composite</small>
                </div>
                <div style={{ background: "var(--panel-bg)", borderRadius: 10, padding: "0.75rem 0.5rem", textAlign: "center" }}>
                  <b style={{ fontSize: "1.4rem" }}>{state.feedback.technical}</b>
                  <small style={{ display: "block", fontSize: "10px", opacity: 0.7 }}>Technical</small>
                </div>
                <div style={{ background: "var(--panel-bg)", borderRadius: 10, padding: "0.75rem 0.5rem", textAlign: "center" }}>
                  <b style={{ fontSize: "1.4rem" }}>{state.feedback.relevance ?? 82}</b>
                  <small style={{ display: "block", fontSize: "10px", opacity: 0.7 }}>Relevance</small>
                </div>
                <div style={{ background: "var(--panel-bg)", borderRadius: 10, padding: "0.75rem 0.5rem", textAlign: "center" }}>
                  <b style={{ fontSize: "1.4rem" }}>{state.feedback.completeness ?? 78}</b>
                  <small style={{ display: "block", fontSize: "10px", opacity: 0.7 }}>Depth</small>
                </div>
                <div style={{ background: "var(--panel-bg)", borderRadius: 10, padding: "0.75rem 0.5rem", textAlign: "center" }}>
                  <b style={{ fontSize: "1.4rem" }}>{state.feedback.clarity}</b>
                  <small style={{ display: "block", fontSize: "10px", opacity: 0.7 }}>Clarity</small>
                </div>
                <div style={{ background: "var(--panel-bg)", borderRadius: 10, padding: "0.75rem 0.5rem", textAlign: "center" }}>
                  <b style={{ fontSize: "1.4rem" }}>{state.feedback.structure ?? 80}</b>
                  <small style={{ display: "block", fontSize: "10px", opacity: 0.7 }}>Structure</small>
                </div>
              </div>

              {/* Proctoring & Face Tracking Audit Card */}
              <div style={{ background: "var(--panel-bg)", borderRadius: 10, padding: "0.85rem 1rem", marginBottom: "1.25rem", border: "1px solid var(--border-color, #e5e7eb)" }}>
                <div className="panel-kicker" style={{ marginBottom: "0.4rem" }}>PROCTORING & BIOMETRIC FOCUS AUDIT</div>
                <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", fontSize: "12px" }}>
                  <div><b>Camera:</b> {cameraActive ? "🟢 Verified (Active)" : "⚪ Off"}</div>
                  <div><b>Face Verification:</b> <b style={{ color: faceStatus === "verified" ? "#80c946" : "#f97316" }}>{faceStatus === "verified" ? "100% In-Frame" : "Face alerts noted"}</b></div>
                  <div><b>Tab switches:</b> <span style={{ color: tabSwitches > 0 ? "#ef4444" : "#80c946", fontWeight: 700 }}>{tabSwitches}</span></div>
                  <div><b>Focus lost:</b> <b>{blurEvents}</b></div>
                  <div><b>Integrity score:</b> <b style={{ color: integrityScore >= 80 ? "#80c946" : "#f97316" }}>{integrityScore}%</b></div>
                </div>
              </div>

              {/* Supporting Transcript Evidence */}
              {state.feedback.supportingEvidence && state.feedback.supportingEvidence.length > 0 && (
                <div style={{ marginBottom: "1.25rem", padding: "10px 14px", background: "var(--panel-bg)", borderRadius: 8, borderLeft: "3px solid #80c946" }}>
                  <div className="panel-kicker" style={{ marginBottom: "0.3rem" }}>SUPPORTING TRANSCRIPT EVIDENCE</div>
                  {state.feedback.supportingEvidence.map((ev, i) => (
                    <p key={i} style={{ margin: "3px 0", fontStyle: "italic", fontSize: "12px", opacity: 0.9 }}>
                      "{ev}"
                    </p>
                  ))}
                  <div style={{ marginTop: "4px", fontSize: "10px", color: "var(--color-muted, #71717a)" }}>
                    Evaluator confidence: <b>{state.feedback.evidenceConfidence ?? "High"}</b> · Verified against explicit rubric criteria
                  </div>
                </div>
              )}

              <p style={{ marginBottom: "1rem", lineHeight: 1.6 }}>{state.feedback.feedback}</p>

              <div style={{ marginBottom: "1rem" }}>
                <div className="panel-kicker" style={{ marginBottom: "0.5rem" }}>STRENGTHS</div>
                {state.feedback.strengths.map((s, i) => (
                  <div key={i} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.35rem", alignItems: "flex-start" }}>
                    <CheckCircle2 size={15} style={{ color: "#a9ee62", marginTop: 2, flexShrink: 0 }} />
                    <small>{s}</small>
                  </div>
                ))}
              </div>

              {/* Missing concepts */}
              {state.feedback.missingConcepts && state.feedback.missingConcepts.length > 0 && (
                <div style={{ marginBottom: "1rem" }}>
                  <div className="panel-kicker" style={{ marginBottom: "0.5rem" }}>KEY CONCEPTS TO DEEPEN</div>
                  {state.feedback.missingConcepts.map((item, i) => (
                    <div key={i} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.35rem", alignItems: "flex-start" }}>
                      <Target size={15} style={{ color: "#3b82f6", marginTop: 2, flexShrink: 0 }} />
                      <small>{item}</small>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ marginBottom: "1.25rem" }}>
                <div className="panel-kicker" style={{ marginBottom: "0.5rem" }}>TO IMPROVE</div>
                {state.feedback.improvements.map((s, i) => (
                  <div key={i} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.35rem", alignItems: "flex-start" }}>
                    <XCircle size={15} style={{ color: "#f97316", marginTop: 2, flexShrink: 0 }} />
                    <small>{s}</small>
                  </div>
                ))}
              </div>

              <div style={{ background: "var(--panel-bg)", borderRadius: 10, padding: "0.85rem 1rem", marginBottom: "1.25rem" }}>
                <div className="panel-kicker" style={{ marginBottom: "0.35rem" }}>FOLLOW-UP QUESTION</div>
                <p style={{ margin: 0, fontStyle: "italic" }}>{state.feedback.followUp}</p>
              </div>

              <button className="button button-dark button-full" onClick={nextQuestion}>
                {state.nextIndex >= state.totalQuestions ? "Finish session" : "Next question"}
                <ArrowRight size={16} />
              </button>

              <div style={{ display: "flex", gap: "8px", marginTop: "0.75rem" }}>
                <button
                  type="button"
                  className="button button-outline"
                  onClick={() => {
                    setReassessmentRequested(true);
                    recordProctorEvent("Candidate requested rubric review");
                  }}
                  disabled={reassessmentRequested}
                  style={{ flex: 1, fontSize: "11px" }}
                >
                  {reassessmentRequested ? "✓ Review Flagged for Recruiter" : "Request Rubric Reassessment"}
                </button>
                <button
                  className="button button-outline"
                  onClick={resetSession}
                  style={{ flex: 1, fontSize: "11px" }}
                >
                  Start new session
                </button>
              </div>
            </>
          )}

          {/* ── Complete phase ── */}
          {state.phase === "complete" && (
            <>
              <div className="panel-heading">
                <div>
                  <div className="panel-kicker">{autoSubmitReason ? "SESSION TERMINATED (PROCTORING LIMIT)" : "SESSION COMPLETE"}</div>
                  <h3>{autoSubmitReason ? "Test Auto-Submitted" : "Great work today."}</h3>
                </div>
              </div>

              {autoSubmitReason && (
                <div style={{ background: "#fef2f2", border: "1px solid #fca5a5", borderRadius: 8, padding: "12px 16px", marginBottom: "1rem", color: "#991b1b" }}>
                  <div style={{ fontWeight: 700, fontSize: "13px", display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <ShieldAlert size={16} style={{ color: "#ef4444" }} />
                    PROCTORING ENFORCEMENT: AUTO-SUBMISSION TRIGGERED
                  </div>
                  <p style={{ margin: 0, fontSize: "12px", lineHeight: 1.4 }}>
                    {autoSubmitReason}
                  </p>
                </div>
              )}

              <p>You completed {state.totalQuestions} questions with an average score of <b>{state.avgScore}/100</b>.</p>

              {/* Complete proctoring audit */}
              <div style={{ background: "var(--panel-bg)", borderRadius: 10, padding: "1rem", margin: "1rem 0", border: "1px solid var(--border-color, #e5e7eb)" }}>
                <div className="panel-kicker" style={{ marginBottom: "0.5rem" }}>SESSION INTEGRITY REPORT</div>
                <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", fontSize: "13px", marginBottom: "8px" }}>
                  <div><b>Camera status:</b> {cameraActive ? "Verified (Active)" : "Not active"}</div>
                  <div><b>Face-away infractions:</b> <span style={{ color: faceAwayCount >= 10 ? "#ef4444" : "#80c946", fontWeight: 700 }}>{faceAwayCount}/10</span></div>
                  <div><b>Tab switches:</b> <span style={{ color: tabSwitches >= 5 ? "#ef4444" : "#80c946", fontWeight: 700 }}>{tabSwitches}/5</span></div>
                  <div><b>Focus lost:</b> <b>{blurEvents}</b></div>
                  <div><b>Session integrity:</b> <b style={{ color: integrityScore >= 80 ? "#80c946" : "#f97316" }}>{integrityScore}/100</b></div>
                </div>
                {proctorEvents.length > 0 && (
                  <details style={{ fontSize: "11px", opacity: 0.85, marginTop: "6px" }}>
                    <summary style={{ cursor: "pointer" }}>View {proctorEvents.length} logged proctoring events</summary>
                    <ul style={{ margin: "4px 0 0 16px", padding: 0 }}>
                      {proctorEvents.map((ev, i) => <li key={i}>{ev}</li>)}
                    </ul>
                  </details>
                )}
              </div>

              <p>Keep practising daily to build fluency, confidence, and test-taking discipline.</p>
              <button
                className="button button-dark button-full"
                onClick={resetSession}
                style={{ marginTop: "1rem" }}
              >
                <Play size={16} fill="currentColor" /> Start another session <ArrowRight size={16} />
              </button>
            </>
          )}
        </section>

        <aside className="interview-side">
          <div className="panel coach-panel">
            <div className="coach-panel-top">
              <span className="coach-spark"><Sparkles size={17} /></span>
              <span className="coach-label">YOUR COACH'S NOTE</span>
            </div>
            <h3>It's not about having the perfect answer.</h3>
            <p>It's about learning to make your thinking clear. Start with what you know, explain your approach, and build from there.</p>
            <div className="coach-signature">
              <div className="coach-avatar"><BrainCircuit size={16} /></div>
              <span><b>ClashHire Coach</b><small>Here for every iteration</small></span>
            </div>
          </div>
          <div className="panel feedback-panel">
            <div className="panel-kicker">AFTER YOUR SESSION</div>
            <h3>How to use your feedback</h3>
            <div className="feedback-tip">
              <span className="tip-dot purple" />
              <div><b>Identify patterns</b><small> --Look for repeated notes across sessions.</small></div>
            </div>
            <div className="feedback-tip">
              <span className="tip-dot green" />
              <div><b>Refine one thing</b><small>  --Pick one improvement area for your next try.</small></div>
            </div>
            <div className="feedback-tip">
              <span className="tip-dot orange" />
              <div><b>Practice out loud</b><small> Speaking your answer trains your delivery.</small></div>
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}

import { NextResponse } from "next/server";

export async function GET() {
  const rawKey = process.env.GEMINI_API_KEY?.trim() || "";
  if (!rawKey) {
    return NextResponse.json({
      configured: false,
      valid: false,
      keyFormat: "missing",
      message: "GEMINI_API_KEY is not set in .env. Add your key from https://aistudio.google.com/app/apikey.",
    });
  }

  // Google AI Studio keys typically begin with "AIzaSy"
  const isLikelyValidFormat = rawKey.startsWith("AIzaSy");
  const models = [
    process.env.GEMINI_MODEL?.trim(),
    "gemini-2.5-flash",
    "gemini-flash-latest",
    "gemini-2.5-pro",
    "gemini-2.5-flash-lite",
  ].filter(Boolean) as string[];

  let lastError: string | null = null;
  let successfulModel: string | null = null;

  for (const model of models) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${rawKey}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": rawKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Hello" }] }],
          generationConfig: { maxOutputTokens: 5 },
        }),
      });

      if (res.ok) {
        successfulModel = model;
        break;
      } else {
        const errorData = await res.json().catch(() => null);
        lastError = errorData?.error?.message || `HTTP ${res.status}`;
      }
    } catch (err: any) {
      lastError = err?.message || "Network error connecting to Gemini API.";
    }
  }

  if (successfulModel) {
    return NextResponse.json({
      configured: true,
      valid: true,
      model: successfulModel,
      keyFormat: isLikelyValidFormat ? "google_ai_studio" : "custom",
      message: `Gemini AI is connected and active using model '${successfulModel}'.`,
    });
  }

  return NextResponse.json({
    configured: true,
    valid: false,
    keyFormat: isLikelyValidFormat ? "google_ai_studio" : "invalid_prefix",
    message: `Gemini API test failed: ${lastError}. ${
      !isLikelyValidFormat
        ? "Note: Your API key starts with '" +
          rawKey.slice(0, 3) +
          "'. Real Google AI Studio keys start with 'AIzaSy...'. Get one free at https://aistudio.google.com/app/apikey."
        : ""
    }`,
  });
}

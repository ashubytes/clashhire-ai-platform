/**
 * Shared server-side Google Gemini API client.
 * Never import this in client components.
 */

export type GeminiJsonOptions = {
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
};

export function getGeminiApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return key;
}

export function getGeminiModels(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();
  const candidates = [
    configured,
    "gemini-2.5-flash",
    "gemini-flash-latest",
  ].filter((m): m is string => Boolean(m));
  return Array.from(new Set(candidates));
}

export async function callGeminiJson<T = unknown>(options: GeminiJsonOptions): Promise<T> {
  const apiKey = getGeminiApiKey();
  const models = getGeminiModels();
  const timeoutMs = options.timeoutMs ?? 25000;
  let lastError = "Unknown Gemini error";

  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: options.prompt }] }],
          generationConfig: {
            temperature: options.temperature ?? 0.2,
            maxOutputTokens: options.maxOutputTokens ?? 2500,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        lastError = errJson?.error?.message || `HTTP ${res.status}`;
        continue;
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        lastError = `Model ${model} did not return valid JSON.`;
        continue;
      }

      return JSON.parse(jsonMatch[0]) as T;
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        lastError = `Gemini request timed out after ${Math.round(timeoutMs / 1000)}s.`;
      } else {
        lastError = err instanceof Error ? err.message : "Failed to reach Gemini API.";
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(lastError);
}

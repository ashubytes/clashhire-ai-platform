import { NextRequest } from "next/server";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import { badRequest, ok, serverError, unauthorized } from "@/lib/api-response";
import { getSessionFromRequest } from "@/lib/session";
import { getGeminiModels } from "@/lib/gemini";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"] as const;

function getExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : "";
}

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractPdfTextWithGemini(buffer: Buffer): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return "";

  for (const model of getGeminiModels()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  inlineData: {
                    mimeType: "application/pdf",
                    data: buffer.toString("base64"),
                  },
                },
                {
                  text: "Extract all readable text from this candidate's resume verbatim. Preserve headings for Contact Information, Education, Technical Skills, Projects, Experience, Certifications, and Achievements. Output only the clean extracted text.",
                },
              ],
            },
          ],
        }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
      if (text.length >= 30) return text;
    } catch {
      // Try next model
    } finally {
      clearTimeout(timer);
    }
  }
  return "";
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) return unauthorized();

    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return badRequest("No file uploaded. Please upload a PDF, DOCX, TXT, or MD resume.");
    }

    const uploadedFile = file as File;
    const fileName = uploadedFile.name || "resume";
    const ext = getExtension(fileName);

    if (!ALLOWED_EXTENSIONS.includes(ext as (typeof ALLOWED_EXTENSIONS)[number])) {
      return badRequest(
        `Unsupported file format (${ext || "unknown"}). Please upload a PDF, DOCX, TXT, or MD file.`
      );
    }

    if (uploadedFile.size === 0) {
      return badRequest("The uploaded file is empty (0 bytes). Please upload a valid resume.");
    }

    if (uploadedFile.size > MAX_FILE_SIZE_BYTES) {
      return badRequest("File exceeds the 5 MB size limit. Please upload a smaller document.");
    }

    const arrayBuffer = await uploadedFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extractedText = "";
    let extractionMethod = "";

    if (ext === ".pdf") {
      // Validate PDF header signature (allow leading whitespace/BOM)
      if (!buffer.subarray(0, 32).toString("ascii").includes("%PDF")) {
        return badRequest("The uploaded file does not appear to be a valid PDF document.");
      }

      let parser: PDFParse | null = null;
      try {
        parser = new PDFParse({ data: buffer });
        const result = await parser.getText();
        const text = cleanExtractedText(result?.text ?? "");
        if (text.length >= 30) {
          extractedText = text;
          extractionMethod = "pdf-parse";
        }
      } catch (err) {
        console.warn("[pdf-parse failed]", err);
      } finally {
        if (parser) {
          await parser.destroy().catch(() => undefined);
        }
      }

      // Scanned or image-based PDF fallback via Gemini Multimodal
      if (!extractedText || extractedText.length < 30) {
        const geminiText = cleanExtractedText(await extractPdfTextWithGemini(buffer));
        if (geminiText.length >= 30) {
          extractedText = geminiText;
          extractionMethod = "gemini-ocr";
        }
      }

      if (!extractedText || extractedText.length < 30) {
        return badRequest(
          "Could not extract readable text from this PDF. It may be scanned, image-only, password-protected, or corrupted."
        );
      }
    } else if (ext === ".docx") {
      try {
        const result = await mammoth.extractRawText({ buffer });
        const text = cleanExtractedText(result.value ?? "");
        if (text.length < 20) {
          return badRequest(
            "The uploaded DOCX file appears to be empty or contains no readable text."
          );
        }
        extractedText = text;
        extractionMethod = "mammoth-docx";
      } catch (err) {
        console.warn("[mammoth docx failed]", err);
        return badRequest(
          "Could not parse this DOCX file. Please ensure it is a valid, uncorrupted Word (.docx) document."
        );
      }
    } else {
      // .txt or .md
      if (buffer.includes(0)) {
        return badRequest("The uploaded text file contains binary data and cannot be read.");
      }
      const text = cleanExtractedText(buffer.toString("utf-8"));
      if (text.length < 20) {
        return badRequest("The uploaded text file is too short or empty.");
      }
      extractedText = text;
      extractionMethod = "utf-8";
    }

    return ok({
      text: extractedText,
      fileName,
      fileType: ext.replace(".", "").toUpperCase(),
      method: extractionMethod,
      charCount: extractedText.length,
      wordCount: extractedText.split(/\s+/).filter(Boolean).length,
    });
  } catch (err) {
    console.error("[resume parse error]", err);
    return serverError("Failed to process the uploaded resume.");
  }
}

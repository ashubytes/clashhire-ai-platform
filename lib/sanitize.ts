/** Normalize user supplied plain text; render all stored text as text, never HTML. */
export function cleanText(value: string) {
  return value.normalize("NFC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
}

export function cleanTextList(values: string[]) {
  return values.map(cleanText).filter(Boolean);
}

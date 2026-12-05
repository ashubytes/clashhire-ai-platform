/** Runtime-independent signed session token helpers shared by Next and Socket.IO. */
export const SESSION_COOKIE_NAME = "clashhire_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;
const SECRET = process.env.SESSION_SECRET ?? "clashhire_fallback_secret_not_for_prod";

export type SessionPayload = {
  userId: string;
  role: "STUDENT" | "RECRUITER" | "ADMIN";
  name: string;
  email: string;
  iat: number;
  exp: number;
};

async function importKey() {
  if (process.env.NODE_ENV === "production" && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) {
    throw new Error("SESSION_SECRET must contain at least 32 characters in production.");
  }
  return crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function b64url(buf: ArrayBuffer | Uint8Array) {
  return Buffer.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf))
    .toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}

function fromB64url(value: string) {
  return Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

export async function signToken(payload: Omit<SessionPayload, "iat" | "exp">) {
  const now = Math.floor(Date.now() / 1000);
  const full = { ...payload, iat: now, exp: now + SESSION_MAX_AGE };
  const enc = new TextEncoder();
  const header = b64url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = b64url(enc.encode(JSON.stringify(full)));
  const key = await importKey();
  const message = enc.encode(`${header}.${body}`);
  const signature = await crypto.subtle.sign("HMAC", key, message);
  return `${header}.${body}.${b64url(signature)}`;
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    const enc = new TextEncoder();
    const key = await importKey();
    const valid = await crypto.subtle.verify(
      "HMAC", key,
      fromB64url(signature),
      enc.encode(`${header}.${body}`),
    );
    if (!valid) return null;
    const payload = JSON.parse(fromB64url(body).toString()) as SessionPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

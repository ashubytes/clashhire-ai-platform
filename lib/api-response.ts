/**
 * Shared API response helpers.
 * Keeps all API routes consistent.
 */
import { NextResponse } from "next/server";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function created<T>(data: T) {
  return ok(data, 201);
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

export function badRequest(message: string, details?: unknown) {
  return NextResponse.json(
    { success: false, error: message, details },
    { status: 400 }
  );
}

export function unauthorized(message = "Authentication required") {
  return NextResponse.json(
    { success: false, error: message },
    { status: 401 }
  );
}

export function forbidden(message = "Access denied") {
  return NextResponse.json(
    { success: false, error: message },
    { status: 403 }
  );
}

export function notFound(message = "Not found") {
  return NextResponse.json(
    { success: false, error: message },
    { status: 404 }
  );
}

export function conflict(message: string) {
  return NextResponse.json(
    { success: false, error: message },
    { status: 409 }
  );
}

export function tooManyRequests(retryAfter: number) {
  return NextResponse.json(
    { success: false, error: "Too many requests. Please try again shortly." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}

export function serverError(message = "Internal server error") {
  return NextResponse.json(
    { success: false, error: message },
    { status: 500 }
  );
}

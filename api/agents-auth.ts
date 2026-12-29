import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Server-side gate for the /agents dashboard.
//   POST   {password} -> sets the session cookie, or 401
//   GET               -> {ok} depending on whether the cookie is valid
//   DELETE            -> clears the cookie
// AGENTS_DASHBOARD_PASSWORD is server-only. Never give it a VITE_ prefix, which
// would inline it into the public bundle. If it is unset, access is denied.

const COOKIE_NAME = "crediteval_agents";
const SESSION_SECONDS = 60 * 60 * 12;

function getPassword() {
  return process.env.AGENTS_DASHBOARD_PASSWORD || "";
}

// Hashing first gives equal-length buffers, so length is not leaked either.
function safeEqual(a: string, b: string) {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

// The token is keyed by the password, so changing it ends every session.
function sign(expiresAt: string, password: string) {
  return createHmac("sha256", password)
    .update(`agents-session:${expiresAt}`)
    .digest("hex");
}

function hasValidSession(request: Request, password: string) {
  const prefix = `${COOKIE_NAME}=`;
  const token = (request.headers.get("cookie") || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
  const match = /^(\d{1,12})\.([0-9a-f]{64})$/.exec(token || "");
  if (!match) return false;
  const [, expiresAt, signature] = match;
  return (
    safeEqual(signature, sign(expiresAt, password)) &&
    Number(expiresAt) > Date.now() / 1000
  );
}

function cookie(value: string, maxAge: number) {
  return `${COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function json(ok: boolean, status = 200, setCookie?: string) {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(JSON.stringify({ ok }), { status, headers });
}

export function GET(request: Request) {
  const password = getPassword();
  return json(Boolean(password) && hasValidSession(request, password));
}

export async function POST(request: Request) {
  const password = getPassword();
  if (!password) {
    console.error("AGENTS_DASHBOARD_PASSWORD is not set; denying access.");
    return json(false, 401);
  }

  const body = await request.json().catch(() => null);
  const submitted = body?.password;
  if (typeof submitted !== "string" || !safeEqual(submitted, password)) {
    return json(false, 401);
  }

  const expiresAt = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return json(
    true,
    200,
    cookie(`${expiresAt}.${sign(expiresAt, password)}`, SESSION_SECONDS),
  );
}

export function DELETE() {
  return json(true, 200, cookie("", 0));
}

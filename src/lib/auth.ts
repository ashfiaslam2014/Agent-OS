import * as bcrypt from "bcryptjs";
import * as path from "path";
import { promises as fs } from "fs";
import * as crypto from "crypto";

const AUTH_FILE = "/opt/data/agent-hub/auth.json";
const JWT_SECRET = process.env.AGENT_HUB_JWT_SECRET || "agent-hub-dev-secret-change-in-prod";
const COOKIE_NAME = "agent-hub-session";
const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // 7 days in seconds

export interface AuthConfig {
  username: string;
  passwordHash: string;
}

export interface SessionPayload {
  username: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function base64UrlEncode(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf) : buf;
  return b.toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

export function createSessionToken(username: string): string {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const payload = { username, iat: now, exp: now + SESSION_MAX_AGE };

  const headerB64 = base64UrlEncode(JSON.stringify(header));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const signedData = `${headerB64}.${payloadB64}`;

  const signature = crypto.createHmac("sha256", JWT_SECRET).update(signedData).digest();
  const sigB64 = base64UrlEncode(signature);

  return `${signedData}.${sigB64}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;
    const signedData = `${headerB64}.${payloadB64}`;

    const expectedSig = crypto.createHmac("sha256", JWT_SECRET).update(signedData).digest();
    const expectedB64 = base64UrlEncode(expectedSig);

    if (signatureB64 !== expectedB64) return null;

    const payloadJson = Buffer.from(payloadB64.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString();
    const payload = JSON.parse(payloadJson) as { username?: string; exp?: number };

    if (payload.exp && Date.now() >= payload.exp * 1000) {
      return null;
    }

    if (typeof payload.username === "string") {
      return { username: payload.username };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getAuthConfig(): Promise<AuthConfig | null> {
  try {
    const content = await fs.readFile(AUTH_FILE, "utf-8");
    return JSON.parse(content) as AuthConfig;
  } catch {
    return null;
  }
}

export async function saveAuthConfig(username: string, passwordHash: string): Promise<void> {
  const dir = path.dirname(AUTH_FILE);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(AUTH_FILE, JSON.stringify({ username, passwordHash }, null, 2), "utf-8");
}

export function isAuthenticated(request: Request): SessionPayload | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const cookies = Object.fromEntries(
    cookieHeader.split("; ").map((c) => {
      const [key, ...val] = c.split("=");
      return [key, val.join("=")];
    })
  );
  const token = cookies[COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token);
}

export { COOKIE_NAME, SESSION_MAX_AGE };

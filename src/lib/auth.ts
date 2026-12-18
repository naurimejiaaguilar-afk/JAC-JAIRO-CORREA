import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, inArray, lt } from "drizzle-orm";
import { db } from "@/db";
import { admins, adminSessions } from "@/db/schema";
import { getAdminUsername } from "@/lib/admin-config";

export const SESSION_COOKIE = "jac_session";
const EMBEDDED_SESSION_COOKIE = "jac_session_embedded";
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export type SessionPayload = { sub: number; usuario: string; nombre: string; exp: number };

type RequestSession = { session: SessionPayload; token: string };
const runtime = globalThis as typeof globalThis & { __jacRequestSession?: AsyncLocalStorage<RequestSession> };
const requestSession = runtime.__jacRequestSession ?? new AsyncLocalStorage<RequestSession>();
runtime.__jacRequestSession = requestSession;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [algo, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === derived.length && timingSafeEqual(derived, expected);
}

function tokenHash(token: string): string { return createHash("sha256").update(token).digest("hex"); }

async function usesHttps(): Promise<boolean> {
  const h = await headers();
  const protocol = h.get("x-forwarded-proto")?.split(",")[0].trim();
  if (protocol) return protocol === "https";
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(h.get("host") ?? "")) return false;
  return process.env.NODE_ENV === "production";
}

export async function isSameOriginRequest(): Promise<boolean> {
  const h = await headers();
  if (h.get("sec-fetch-site") === "cross-site") return false;
  const origin = h.get("origin");
  if (!origin) return true;
  try {
    return [h.get("host"), h.get("x-forwarded-host")?.split(",")[0].trim()].includes(new URL(origin).host);
  } catch { return false; }
}

/** Únicamente el usuario configurado y sesiones no vencidas pueden acceder. */
async function findSession(tokens: string[]): Promise<SessionPayload | null> {
  const hashes = [...new Set(tokens.filter(token => TOKEN_PATTERN.test(token)).map(tokenHash))];
  if (!hashes.length) return null;
  const [row] = await db
    .select({ sub: admins.id, usuario: admins.usuario, nombre: admins.nombre, expiresAt: adminSessions.expiresAt })
    .from(adminSessions)
    .innerJoin(admins, eq(adminSessions.adminId, admins.id))
    .where(and(inArray(adminSessions.tokenHash, hashes), gt(adminSessions.expiresAt, new Date()), eq(admins.usuario, getAdminUsername())))
    .limit(1);
  return row ? { sub: row.sub, usuario: row.usuario, nombre: row.nombre, exp: Math.floor(row.expiresAt.getTime() / 1000) } : null;
}

/** Contexto aislado por petición; nunca concede acceso sin validarlo primero en PostgreSQL. */
export async function withSessionToken(token: string, handler: () => Promise<Response>): Promise<Response | null> {
  const session = await findSession([token]);
  if (!session) return null;
  return requestSession.run({ token, session }, handler);
}

export async function createSession(admin: { id: number; usuario: string; nombre: string }) {
  if (admin.usuario !== getAdminUsername()) throw new Error("Administrador no autorizado.");
  const accessToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));
  await db.insert(adminSessions).values({ adminId: admin.id, tokenHash: tokenHash(accessToken), expiresAt });
  const jar = await cookies();
  const secure = await usesHttps();
  const common = { httpOnly: true, path: "/", maxAge: SESSION_TTL_SECONDS, priority: "high" as const };
  jar.set(SESSION_COOKIE, accessToken, { ...common, sameSite: "lax", secure });
  if (secure) jar.set(EMBEDDED_SESSION_COOKIE, accessToken, { ...common, sameSite: "none", secure: true, partitioned: true });
  return { accessToken, expiresAt: expiresAt.getTime() };
}

export async function getSession(): Promise<SessionPayload | null> {
  const current = requestSession.getStore();
  if (current) return current.session;
  const h = await headers();
  const tabToken = h.get("x-jac-session");
  if (tabToken) return findSession([tabToken]);
  const bearer = h.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (bearer) return findSession([bearer]);
  const jar = await cookies();
  return findSession([jar.get(SESSION_COOKIE)?.value ?? "", jar.get(EMBEDDED_SESSION_COOKIE)?.value ?? ""]);
}

export async function destroySession() {
  const jar = await cookies();
  const h = await headers();
  const bearer = h.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  const tokens = [requestSession.getStore()?.token, h.get("x-jac-session"), bearer, jar.get(SESSION_COOKIE)?.value, jar.get(EMBEDDED_SESSION_COOKIE)?.value]
    .filter((token): token is string => Boolean(token && TOKEN_PATTERN.test(token)));
  if (tokens.length) await db.delete(adminSessions).where(inArray(adminSessions.tokenHash, tokens.map(tokenHash)));
  const secure = await usesHttps();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 0 });
  if (secure) jar.set(EMBEDDED_SESSION_COOKIE, "", { httpOnly: true, sameSite: "none", secure: true, partitioned: true, path: "/", maxAge: 0 });
}

export async function requireAdmin(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return session;
}

export async function apiGuard(): Promise<SessionPayload | null> {
  if (requestSession.getStore()) return getSession();
  const h = await headers();
  const hasExplicitToken = h.has("x-jac-session") || Boolean(h.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/));
  if (!hasExplicitToken && !(await isSameOriginRequest())) return null;
  return getSession();
}

export async function authenticate(usuario: string, password: string) {
  const normalized = usuario.trim();
  if (normalized !== getAdminUsername()) return null;
  const [admin] = await db.select().from(admins).where(eq(admins.usuario, normalized)).limit(1);
  return admin && verifyPassword(password, admin.passwordHash) ? admin : null;
}

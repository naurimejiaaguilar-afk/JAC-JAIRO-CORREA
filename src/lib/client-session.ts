"use client";

const STORAGE_KEY = "jac_tab_session_v1";
type StoredSession = { token: string; expiresAt: number };
let memorySession: StoredSession | null = null;

/** La contraseña nunca se conserva en el navegador ni se envía en enlaces. */
export function saveAccessToken(token: string, expiresAt: number) {
  memorySession = { token, expiresAt };
  try { window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(memorySession)); } catch { /* Usar memoria si el almacenamiento está bloqueado. */ }
}

export function clearAccessToken() {
  memorySession = null;
  try { window.sessionStorage.removeItem(STORAGE_KEY); } catch { /* Memoria limpia. */ }
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  if (!memorySession) {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) memorySession = JSON.parse(raw) as StoredSession;
    } catch { /* Usar memoria. */ }
  }
  if (!memorySession) return null;
  // Solo el reloj del servidor decide si venció. Un reloj incorrecto en el celular no debe impedir entrar.
  if (typeof memorySession.token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(memorySession.token)) {
    clearAccessToken();
    return null;
  }
  return memorySession.token;
}

async function serializeBody(body: RequestInit["body"]): Promise<unknown> {
  if (body == null) return undefined;
  if (body instanceof FormData) {
    const file = body.get("file");
    if (file instanceof Blob) return { csv: await file.text() };
    return { csv: String(body.get("csv") ?? "") };
  }
  if (typeof body === "string") return JSON.parse(body);
  throw new Error("Formato de solicitud no admitido.");
}

/**
 * El intermediario recibe la sesión en un cuerpo JSON HTTPS, no en cookies,
 * parámetros de URL ni cabeceras que pueda retirar el proxy de vista previa.
 */
export async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const url = new URL(input, window.location.origin);
  if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/")) {
    throw new Error("La sesión solo puede enviarse a esta plataforma.");
  }
  const token = getAccessToken();
  const response = token
    ? await fetch("/api/admin/bridge", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        signal: init.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionToken: token, path: url.pathname + url.search, method: (init.method ?? "GET").toUpperCase(), payload: await serializeBody(init.body) }),
      })
    : await fetch(url.href, { ...init, credentials: "include", cache: "no-store" });
  // Una petición tardía de una sesión antigua no debe borrar un inicio de sesión nuevo.
  if (response.status === 401 && token && getAccessToken() === token) clearAccessToken();
  return response;
}

export async function downloadWithSession(url: string, filename: string) {
  const response = await adminFetch(url);
  if (!response.ok) throw new Error("No fue posible descargar el documento. Verifique su sesión.");
  const blobUrl = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
}

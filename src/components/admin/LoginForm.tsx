"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { adminFetch, clearAccessToken, getAccessToken, saveAccessToken } from "@/lib/client-session";
import type { ClientSession, LoginResult } from "@/lib/session-types";

type Props = {
  onSuccess?: (session: ClientSession) => void | Promise<void>;
  redirectTo?: string;
};

export function LoginForm({ onSuccess, redirectTo = "/agregar" }: Props) {
  const router = useRouter();
  const id = useId();
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Si la cookie está bloqueada pero ya existe una sesión de esta pestaña, reutilizarla.
  useEffect(() => {
    if (onSuccess || !getAccessToken()) return;
    let active = true;
    void adminFetch("/api/admin/session")
      .then(async response => {
        if (response.ok && (await response.json()).authenticated && active) router.replace("/agregar");
      })
      .catch(() => { /* El formulario sigue disponible si hay un problema de red. */ });
    return () => { active = false; };
  }, [onSuccess, router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario, password }),
      });
      const json = await response.json() as LoginResult;
      if (!response.ok || !json.ok || !json.accessToken || !json.session) {
        setError(json.message ?? "No fue posible iniciar sesión.");
        return;
      }

      // Conservar el acceso por pestaña (o en memoria si el navegador bloquea el almacenamiento).
      saveAccessToken(json.accessToken, json.session.expiresAt);
      const verification = await adminFetch("/api/admin/session");
      const session = await verification.json() as ClientSession & { ok?: boolean; message?: string };
      if (!verification.ok || !session.authenticated) {
        if (getAccessToken() === json.accessToken) clearAccessToken();
        setError(session.message ?? "No se pudo conectar con el servicio de acceso. Intente nuevamente.");
        return;
      }

      setPassword("");
      if (onSuccess) {
        await onSuccess(session);
      } else {
        // Navegación interna: conserva la sesión en memoria aunque no haya cookies ni almacenamiento.
        const target = redirectTo.startsWith("/agregar") ? redirectTo : "/agregar";
        router.replace(target);
      }
    } catch {
      setError("No se pudo conectar con la plataforma. Revise su conexión e intente nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="block text-sm font-bold text-slate-700" htmlFor={`${id}-usuario`}>Usuario</label>
        <input id={`${id}-usuario`} name="usuario" value={usuario} onChange={event => setUsuario(event.target.value)} autoComplete="username" required placeholder="Su número de cédula" className="mt-1 w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-jac-blue focus:ring-4 focus:ring-jac-blue/15" />
      </div>
      <div>
        <label className="block text-sm font-bold text-slate-700" htmlFor={`${id}-password`}>Contraseña</label>
        <input id={`${id}-password`} name="password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required placeholder="••••••••" className="mt-1 w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-jac-blue focus:ring-4 focus:ring-jac-blue/15" />
      </div>
      {error ? <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</p> : null}
      <button type="submit" disabled={loading} className="btn btn-primary w-full py-4 text-base">{loading ? "Verificando acceso…" : "Entrar"}</button>
      <p className="text-center text-xs text-slate-500">Un solo ingreso para consultar, agregar y gestionar afiliados.</p>
    </form>
  );
}

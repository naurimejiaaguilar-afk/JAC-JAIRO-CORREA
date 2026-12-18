"use client";

import { adminFetch } from "@/lib/client-session";

import { useState } from "react";

export function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [nueva, setNueva] = useState("");
  const [repeat, setRepeat] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (nueva !== repeat) {
      setError("La nueva contraseña y su confirmación no coinciden.");
      return;
    }
    setSaving(true);
    try {
      const response = await adminFetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current, nueva }),
      });
      const json = (await response.json()) as { ok: boolean; message?: string };
      if (!json.ok) {
        setError(json.message ?? "No fue posible actualizar la contraseña.");
        return;
      }
      setMessage(json.message ?? "Contraseña actualizada.");
      setCurrent("");
      setNueva("");
      setRepeat("");
    } catch {
      setError("Error de conexión.");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-jac-blue focus:ring-4 focus:ring-jac-blue/10";

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500" htmlFor="current">
          Contraseña actual
        </label>
        <input id="current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500" htmlFor="nueva">
          Nueva contraseña
        </label>
        <input id="nueva" type="password" value={nueva} onChange={(e) => setNueva(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-500" htmlFor="repeat">
          Confirmar nueva contraseña
        </label>
        <input id="repeat" type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} className={inputClass} />
      </div>

      {error ? (
        <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</p>
      ) : null}
      {message ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={saving}
        className="btn btn-primary"
      >
        {saving ? "Guardando…" : "Actualizar contraseña"}
      </button>
    </form>
  );
}

"use client";

import { adminFetch } from "@/lib/client-session";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ESTADOS } from "@/lib/affiliates";

type Props = { affiliateId: number; estadoActual: string; nombre: string };

export function EstadoControl({ affiliateId, estadoActual, nombre }: Props) {
  const router = useRouter();
  const [estado, setEstado] = useState(estadoActual === "ACTIVO" ? "DESAFILIADO" : "ACTIVO");
  const [motivo, setMotivo] = useState("");
  const [fecha, setFecha] = useState(() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function aplicar(event: React.FormEvent) {
    event.preventDefault();
    if (estado === estadoActual) {
      setErr("Seleccione un estado diferente al actual.");
      return;
    }
    if (!window.confirm(`¿Confirmar el cambio de ${nombre} a ${estado}?`)) return;
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      const response = await adminFetch(`/api/affiliates/${affiliateId}/estado`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado, motivo, fecha }),
      });
      const json = (await response.json()) as { ok: boolean; message?: string };
      if (!json.ok) {
        setErr(json.message ?? "No fue posible cambiar el estado.");
        return;
      }
      setMsg("Estado actualizado y registrado en el historial.");
      setMotivo("");
      router.refresh();
    } catch {
      setErr("Error de conexión.");
    } finally {
      setSaving(false);
    }
  }

  const input =
    "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-jac-blue focus:ring-4 focus:ring-jac-blue/10";

  return (
    <form onSubmit={aplicar} className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {ESTADOS.map((item) => (
          <button
            key={item}
            type="button"
            disabled={item === estadoActual}
            onClick={() => setEstado(item)}
            className={`rounded-xl border-2 px-2 py-2.5 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-40 ${
              estado === item
                ? item === "ACTIVO"
                  ? "border-jac-green bg-jac-green text-white"
                  : item === "DESAFILIADO"
                    ? "border-jac-red bg-jac-red text-white"
                    : "border-amber-500 bg-amber-500 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
            }`}
          >
            {item}
            {item === estadoActual ? <span className="block text-[9px] font-bold">actual</span> : null}
          </button>
        ))}
      </div>
      <div>
        <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500" htmlFor="estado-fecha">
          {estado === "ACTIVO" ? "Fecha de reintegro" : "Fecha de retiro"}
        </label>
        <input id="estado-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={input} />
      </div>
      <div>
        <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500" htmlFor="estado-motivo">
          Motivo / observación
        </label>
        <textarea id="estado-motivo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={input} />
      </div>
      {err ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{err}</p> : null}
      {msg ? <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">{msg}</p> : null}
      <button type="submit" disabled={saving} className={`btn w-full ${estado === "ACTIVO" ? "btn-success" : "btn-danger"}`}>
        {saving ? "Aplicando…" : estado === "ACTIVO" ? "Reintegrar / activar" : `Cambiar a ${estado}`}
      </button>
    </form>
  );
}

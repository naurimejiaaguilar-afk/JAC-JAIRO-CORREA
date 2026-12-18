"use client";

import { useState } from "react";
import { TIPOS_SOLICITUD, TIPO_LABELS } from "@/lib/solicitudes";

type Props = { initialDocumento?: string };

const field =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 outline-none transition focus:border-jac-blue focus:ring-4 focus:ring-jac-blue/10";

export function SolicitudForm({ initialDocumento = "" }: Props) {
  const [documento, setDocumento] = useState(initialDocumento);
  const [telefono, setTelefono] = useState("");
  const [tipo, setTipo] = useState<string>("ACTUALIZACION_DATOS");
  const [mensaje, setMensaje] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  async function enviar(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setOk("");
    try {
      const response = await fetch("/api/solicitudes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documento, telefono, tipo, mensaje }),
      });
      const json = (await response.json()) as { ok: boolean; message?: string };
      if (!json.ok) {
        setError(json.message ?? "No fue posible enviar la solicitud.");
        return;
      }
      setOk(json.message ?? "Solicitud enviada.");
      setMensaje("");
    } catch {
      setError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500" htmlFor="sol-doc">
            Cédula *
          </label>
          <input
            id="sol-doc"
            value={documento}
            onChange={(e) => setDocumento(e.target.value.replace(/[^\d]/g, ""))}
            inputMode="numeric"
            className={field}
          />
        </div>
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500" htmlFor="sol-tel">
            Teléfono de contacto
          </label>
          <input id="sol-tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} inputMode="tel" className={field} />
        </div>
      </div>
      <div>
        <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500" htmlFor="sol-tipo">
          Tipo de solicitud
        </label>
        <select id="sol-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className={field}>
          {TIPOS_SOLICITUD.map((item) => (
            <option key={item} value={item}>
              {TIPO_LABELS[item]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500" htmlFor="sol-msg">
          Describa su solicitud *
        </label>
        <textarea
          id="sol-msg"
          rows={4}
          value={mensaje}
          onChange={(e) => setMensaje(e.target.value)}
          placeholder="Ej: cambié de dirección, ahora vivo en la Cra 5 # 9-18."
          className={field}
        />
      </div>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{error}</p> : null}
      {ok ? <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">{ok}</p> : null}
      <button type="submit" disabled={loading} className="btn btn-success w-full sm:w-auto">
        {loading ? "Enviando…" : "Enviar solicitud a la Junta"}
      </button>
    </form>
  );
}

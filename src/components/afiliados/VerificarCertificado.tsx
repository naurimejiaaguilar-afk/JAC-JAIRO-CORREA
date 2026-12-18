"use client";

import { useState } from "react";

type Resultado =
  | { valido: false }
  | {
      valido: true;
      nombre: string;
      documento: string;
      estadoEmision: string;
      estadoActual: string;
      ultimaEmision: string;
      tituloDocumento?: string;
    };

export function VerificarCertificado() {
  const [codigo, setCodigo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);

  async function verificar(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResultado(null);
    try {
      const response = await fetch("/api/verificar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo }),
      });
      const json = (await response.json()) as { ok: boolean; data?: Resultado; message?: string };
      if (!json.ok || !json.data) setError(json.message ?? "No fue posible verificar.");
      else setResultado(json.data);
    } catch {
      setError("Error de conexión.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <form onSubmit={verificar} className="flex flex-col gap-2 sm:flex-row">
        <input
          value={codigo}
          onChange={(event) => setCodigo(event.target.value.toUpperCase())}
          placeholder="JAC-XXXX-XXXX-XXXX"
          maxLength={18}
          className="w-full rounded-2xl border border-slate-300 px-4 py-3 font-mono font-bold tracking-wider outline-none focus:border-jac-blue focus:ring-4 focus:ring-jac-blue/15"
        />
        <button type="submit" disabled={loading} className="btn btn-primary">
          {loading ? "Verificando…" : "Verificar"}
        </button>
      </form>
      {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{error}</p> : null}
      {resultado ? (
        resultado.valido ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
            <p className="font-black text-emerald-700">✓ Documento verificado</p>
            {resultado.tituloDocumento ? <p className="mt-1 font-black text-slate-800">{resultado.tituloDocumento}</p> : null}
            <p className="mt-1 text-slate-700">
              Expedido a <b>{resultado.nombre}</b> (C.C. {resultado.documento}).
            </p>
            <p className="text-slate-600">
              Estado al emitir: <b>{resultado.estadoEmision}</b> · Estado actual: <b>{resultado.estadoActual}</b> · Última
              emisión: {resultado.ultimaEmision}
            </p>
            {resultado.estadoEmision !== "—" && resultado.estadoActual !== resultado.estadoEmision ? <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">El estado cambió después de emitir este documento. Revise el estado actual antes de utilizarlo para un trámite.</p> : null}
          </div>
        ) : (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm">
            <p className="font-black text-rose-700">✗ Código no encontrado</p>
            <p className="text-slate-600">Este código no corresponde a ninguna carta o certificado emitido por la plataforma.</p>
          </div>
        )
      ) : null}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useId, useState } from "react";
import type { ConsultaResult } from "@/app/api/consulta/route";
import { certificateInfo } from "@/lib/certificate-kind";
import { ConsultaDetails } from "@/components/consultation/ConsultaDetails";

type Props = { initialDocumento?: string; showPortalLink?: boolean; autoFocus?: boolean; mode?: "afiliados" | "desafiliados" };

export function ConsultaClient({ initialDocumento = "", showPortalLink = false, autoFocus = false, mode = "afiliados" }: Props) {
  const inputId = useId();
  const [documento, setDocumento] = useState(initialDocumento);
  const [result, setResult] = useState<ConsultaResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const withdrawalPortal = mode === "desafiliados";

  const consultar = useCallback(async (value: string) => {
    const clean = value.trim();
    if (!clean) { setError("Escriba su número de cédula."); return; }
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/consulta", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documento: clean }) });
      const json = await response.json() as { ok: boolean; data?: ConsultaResult; message?: string };
      if (!response.ok || !json.ok || !json.data) setError(json.message ?? "No fue posible realizar la consulta.");
      else setResult(json.data);
    } catch { setError("Error de conexión. Intente nuevamente."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (initialDocumento) void consultar(initialDocumento); }, [initialDocumento, consultar]);

  async function downloadDocument() {
    if (!result?.encontrado) return;
    const info = certificateInfo(result.estado);
    setDownloading(true);
    setError("");
    try {
      const response = await fetch(`/api/certificado?documento=${encodeURIComponent(result.documento)}&tipo=${info.kind}&descargar=1`, { cache: "no-store" });
      if (!response.ok) {
        const json = await response.json().catch(() => ({})) as { message?: string };
        if (response.status === 409) await consultar(result.documento);
        setError(json.message ?? "No fue posible descargar el documento. Intente nuevamente.");
        return;
      }
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `${info.filenamePrefix}-${result.documento}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 30_000);
    } catch { setError("No se pudo descargar el documento. Revise su conexión."); }
    finally { setDownloading(false); }
  }

  if (result?.encontrado) {
    const info = certificateInfo(result.estado);
    const portal = result.activo ? "/afiliados" : "/desafiliados";
    return (
      <div className="space-y-4">
        <div className={`overflow-hidden rounded-2xl border ${result.activo ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}>
          <div className={`flex items-center gap-3 px-4 py-3 text-white ${result.activo ? "bg-jac-green" : "bg-jac-red"}`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg">{result.activo ? "✓" : "↗"}</span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest opacity-90">{result.activo ? "Afiliado activo" : `Estado: ${result.estado}`}</p>
              <p className="text-base font-black leading-tight">{result.nombre}</p>
            </div>
          </div>
          <p className="px-4 py-3 text-sm text-slate-700">{result.mensaje}</p>
        </div>

        {withdrawalPortal && result.activo ? (
          <p className="rounded-2xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">Su afiliación está activa. No corresponde emitir una carta de desafiliación; puede descargar su certificado de afiliación.</p>
        ) : null}
        {error ? <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</p> : null}

        <ConsultaDetails result={result} />

        <div className="space-y-2">
          <p className="text-sm font-black text-slate-800">Documento que le corresponde según su estado: <span className="text-jac-blue">{info.title}</span></p>
          <button type="button" onClick={() => void downloadDocument()} disabled={downloading} className={`btn w-full py-4 text-sm sm:text-base ${result.activo ? "btn-success" : "btn-danger"}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="shrink-0"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            {downloading ? "Preparando documento…" : info.downloadLabel}
          </button>
          <a href={`/api/certificado?documento=${encodeURIComponent(result.documento)}&tipo=${info.kind}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline w-full">Ver en pantalla</a>
        </div>
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">Código de verificación: <span className="font-mono font-bold text-slate-700">{result.codigo}</span></p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={() => { setResult(null); setDocumento(""); setError(""); }} className="btn btn-ghost btn-sm">← Consultar otra cédula</button>
          {showPortalLink ? <a href={`${portal}?documento=${encodeURIComponent(result.documento)}#solicitud`} className="btn btn-outline btn-sm">{result.activo ? "Actualizar mis datos" : "Solicitar reintegro"}</a> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form onSubmit={event => { event.preventDefault(); void consultar(documento); }} className="space-y-3">
        <label htmlFor={inputId} className="block text-sm font-bold text-slate-700">Número de cédula</label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-slate-400"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.8-1.4 1.8-2 3-2s2.2.6 3 2M14 10h4M14 13h3" strokeLinecap="round" /></svg></span>
          <input id={inputId} value={documento} onChange={event => setDocumento(event.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" autoComplete="off" autoFocus={autoFocus} maxLength={15} placeholder="Escriba su cédula" className={`w-full rounded-2xl border border-slate-300 bg-white py-4 pl-12 pr-4 text-lg font-bold tracking-wider shadow-sm outline-none transition ${withdrawalPortal ? "focus:border-jac-red focus:ring-4 focus:ring-jac-red/15" : "focus:border-jac-blue focus:ring-4 focus:ring-jac-blue/15"}`} />
        </div>
        <button type="submit" disabled={loading} className={`btn w-full py-4 text-base ${withdrawalPortal ? "btn-danger" : "btn-primary"}`}>
          {loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Validando…</> : withdrawalPortal ? "Consultar carta de desafiliación" : "Continuar"}
        </button>
      </form>
      {error ? <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{error}</p> : null}
      {result && !result.encontrado ? <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><p className="font-black">Cédula no registrada</p><p className="mt-1">{result.mensaje}</p></div> : null}
      <p className="text-center text-xs text-slate-500">Consulta individual por cédula, sin usuario ni contraseña. No se publican listados.</p>
    </div>
  );
}

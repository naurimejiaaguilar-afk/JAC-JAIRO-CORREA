"use client";

import { useEffect, useState } from "react";
import type { Affiliate, AffiliateHistory, CertificateLog } from "@/db/schema";
import { AffiliateForm } from "@/components/admin/AffiliateForm";
import { HistoryList } from "@/components/admin/HistoryList";
import { adminFetch } from "@/lib/client-session";

type Props = { affiliate: Affiliate; onSaved: (row: Affiliate) => void; onBack: () => void };

export function AffiliateRecord({ affiliate, onSaved, onBack }: Props) {
  const [history, setHistory] = useState<AffiliateHistory[]>([]);
  const [logs, setLogs] = useState<CertificateLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void adminFetch(`/api/affiliates/${affiliate.id}/history`)
      .then(async response => {
        const json = await response.json();
        if (!response.ok || !json.ok) throw new Error(json.message ?? "No se pudo cargar el historial.");
        if (active) { setHistory(json.history); setLogs(json.logs); }
      })
      .catch(error => { if (active) setError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [affiliate.id]);

  return (
    <div className="space-y-5">
      <div className="rounded-3xl bg-white p-5 sm:p-7">
        <button type="button" onClick={onBack} className="mb-4 text-sm font-bold text-jac-blue hover:underline">← Volver al listado</button>
        <h2 className="text-xl font-black text-slate-900">{affiliate.nombreAfiliado}</h2>
        <p className="mb-6 text-sm text-slate-500">C.C. {affiliate.numeroIdentificacion} · {affiliate.estado} · Modificar información</p>
        <AffiliateForm key={affiliate.id} affiliate={affiliate} onSaved={onSaved} onCancel={onBack} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-3xl bg-white p-5 sm:p-7">
          <h3 className="mb-4 text-lg font-black text-slate-900">Historial del afiliado</h3>
          {loading ? <p className="text-sm text-slate-500">Cargando historial…</p> : error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : <HistoryList items={history} />}
        </div>
        <div className="rounded-3xl bg-white p-5 sm:p-7">
          <h3 className="mb-4 text-lg font-black text-slate-900">Cartas y certificados emitidos</h3>
          <ul className="space-y-2 text-sm text-slate-600">
            {logs.map(log => <li key={log.id} className="rounded-xl bg-slate-50 px-3 py-2">{new Date(log.createdAt).toLocaleString("es-CO")} · {log.estado || "—"}</li>)}
            {!loading && !logs.length ? <li>Sin descargas registradas.</li> : null}
          </ul>
        </div>
      </div>
    </div>
  );
}

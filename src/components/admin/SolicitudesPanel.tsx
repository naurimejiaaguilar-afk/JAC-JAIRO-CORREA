"use client";

import { adminFetch } from "@/lib/client-session";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Solicitud } from "@/db/schema";
import { TIPO_LABELS } from "@/lib/solicitudes";

type Props = { items: Solicitud[] };

const FILTROS = ["PENDIENTE", "ATENDIDA", "RECHAZADA", "TODAS"] as const;

export function SolicitudesPanel({ items }: Props) {
  const router = useRouter();
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>("PENDIENTE");
  const [busy, setBusy] = useState<number | null>(null);
  const [notice, setNotice] = useState("");

  const visibles = useMemo(
    () => (filtro === "TODAS" ? items : items.filter((item) => item.estado === filtro)),
    [items, filtro],
  );

  async function actualizar(item: Solicitud, estado: string) {
    const respuesta = window.prompt("Respuesta o nota interna (opcional):", item.respuesta ?? "");
    if (respuesta === null) return;
    setBusy(item.id);
    setNotice("");
    try {
      const response = await adminFetch(`/api/solicitudes/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado, respuesta }),
      });
      const json = (await response.json()) as { ok: boolean; message?: string };
      setNotice(json.ok ? `Solicitud No. ${item.id} marcada como ${estado}.` : json.message ?? "Error");
      router.refresh();
    } catch {
      setNotice("Error de conexión.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card-shadow overflow-hidden rounded-3xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-black text-slate-900">Solicitudes de afiliados</h2>
          <p className="text-xs text-slate-500">Enviadas desde el portal público de afiliados.</p>
        </div>
        <div className="flex flex-wrap gap-1 sm:ml-auto">
          {FILTROS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFiltro(item)}
              className={`btn btn-sm ${filtro === item ? "btn-primary" : "btn-outline"}`}
            >
              {item.charAt(0) + item.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>
      {notice ? <p className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium">{notice}</p> : null}
      <ul className="divide-y divide-slate-100">
        {visibles.map((item) => (
          <li key={item.id} className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-slate-400">No. {item.id}</span>
              <span className="rounded-full bg-jac-blue/10 px-2 py-0.5 text-[11px] font-black text-jac-blue">
                {TIPO_LABELS[item.tipo] ?? item.tipo}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-black ${
                  item.estado === "PENDIENTE"
                    ? "bg-jac-yellow text-slate-900"
                    : item.estado === "ATENDIDA"
                      ? "bg-jac-green text-white"
                      : "bg-slate-300 text-slate-700"
                }`}
              >
                {item.estado}
              </span>
              <span className="text-xs text-slate-500">
                {new Date(item.createdAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}
              </span>
            </div>
            <p className="mt-1 font-black uppercase text-slate-900">
              {item.affiliateId ? (
                <Link href={`/admin/afiliados/${item.affiliateId}`} className="hover:text-jac-blue hover:underline">
                  {item.nombre}
                </Link>
              ) : (
                item.nombre
              )}{" "}
              <span className="text-xs font-semibold normal-case text-slate-500">
                C.C. {item.documento} {item.telefono ? `· Tel. ${item.telefono}` : ""}
              </span>
            </p>
            <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{item.mensaje}</p>
            {item.respuesta ? <p className="mt-1 text-xs italic text-slate-500">Nota: {item.respuesta}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {item.estado !== "ATENDIDA" ? (
                <button type="button" disabled={busy === item.id} onClick={() => void actualizar(item, "ATENDIDA")} className="btn btn-success btn-sm">
                  Marcar atendida
                </button>
              ) : null}
              {item.estado !== "RECHAZADA" ? (
                <button type="button" disabled={busy === item.id} onClick={() => void actualizar(item, "RECHAZADA")} className="btn btn-outline btn-sm">
                  Rechazar
                </button>
              ) : null}
              {item.estado !== "PENDIENTE" ? (
                <button type="button" disabled={busy === item.id} onClick={() => void actualizar(item, "PENDIENTE")} className="btn btn-ghost btn-sm">
                  Reabrir
                </button>
              ) : null}
            </div>
          </li>
        ))}
        {visibles.length === 0 ? <li className="p-8 text-center text-sm text-slate-500">No hay solicitudes en esta categoría.</li> : null}
      </ul>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { adminFetch, clearAccessToken, downloadWithSession } from "@/lib/client-session";
import { useMemo, useState } from "react";
import type { Affiliate, AffiliateHistory, CertificateLog, Solicitud } from "@/db/schema";
import { certificateInfo } from "@/lib/certificate-kind";
import { AdminTable } from "@/components/admin/AdminTable";
import { AffiliateForm } from "@/components/admin/AffiliateForm";
import { SolicitudesPanel } from "@/components/admin/SolicitudesPanel";
import { HistoryList } from "@/components/admin/HistoryList";

type Props = {
  rows: Affiliate[];
  history: AffiliateHistory[];
  logs: CertificateLog[];
  solicitudes: Solicitud[];
  initialSection?: string;
  usuario: string;
};

const SECTIONS = [
  { id: "todos", label: "Base de datos", icon: "🗂️" },
  { id: "afiliados", label: "Afiliados activos", icon: "🟢" },
  { id: "desafiliados", label: "Desafiliados", icon: "🔴" },
  { id: "agregar", label: "Agregar afiliado", icon: "➕" },
  { id: "solicitudes", label: "Solicitudes", icon: "✉️" },
  { id: "certificados", label: "Cartas y certificados", icon: "📄" },
  { id: "historial", label: "Historial", icon: "🕓" },
  { id: "resumen", label: "Resumen", icon: "📊" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

function fmtDateTime(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
}

export function AdminDashboard({ rows, history, logs, solicitudes, initialSection, usuario }: Props) {
  const router = useRouter();
  const [section, setSection] = useState<SectionId>(
    SECTIONS.some((item) => item.id === initialSection) ? (initialSection as SectionId) : "todos",
  );
  const [recargando, setRecargando] = useState(false);

  const counts = useMemo(() => {
    const activos = rows.filter((row) => row.estado === "ACTIVO").length;
    return {
      total: rows.length,
      activos,
      inactivos: rows.length - activos,
      desafiliados: rows.filter((row) => row.estado === "DESAFILIADO").length,
      retirados: rows.filter((row) => row.estado === "RETIRADO").length,
      pendientes: solicitudes.filter((item) => item.estado === "PENDIENTE").length,
      certificados: logs.length,
    };
  }, [rows, solicitudes, logs]);

  const badge: Partial<Record<SectionId, number>> = {
    todos: counts.total,
    afiliados: counts.activos,
    desafiliados: counts.inactivos,
    solicitudes: counts.pendientes,
  };

  function go(id: SectionId) {
    setSection(id);
    window.history.replaceState(null, "", `/admin?seccion=${id}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function recargar() {
    setRecargando(true);
    router.refresh();
    setTimeout(() => setRecargando(false), 700);
  }

  async function salir() {
    await adminFetch("/api/admin/logout", { method: "POST" });
    clearAccessToken();
    window.location.assign("/");
  }

  const current = SECTIONS.find((item) => item.id === section);

  return (
    <div className="space-y-5">
      {/* Acciones principales: siempre visibles, también en celular */}
      <div className="card-shadow flex flex-wrap items-center gap-2 rounded-3xl border border-slate-200 bg-white p-3">
        <span className="hidden text-sm font-black text-slate-900 sm:block">
          {current?.icon} {current?.label}
        </span>
        <span className="rounded-full bg-jac-blue/10 px-3 py-1 text-xs font-black text-jac-blue">
          {counts.total} registros en la base de datos
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button type="button" onClick={recargar} disabled={recargando} className="btn btn-outline btn-sm">
            {recargando ? "Actualizando…" : "↻ Actualizar"}
          </button>
          <button type="button" onClick={() => go("agregar")} className="btn btn-success btn-sm">
            + Agregar afiliado
          </button>
          <button type="button" onClick={() => void downloadWithSession("/api/admin/respaldo", "respaldo-afiliados.json").catch(error => window.alert(error.message))} className="btn btn-outline btn-sm">
            ⬇ Respaldo de la base de datos
          </button>
          <Link href="/admin/cuenta" className="btn btn-outline btn-sm">
            Mi cuenta
          </Link>
          <button type="button" onClick={() => void salir()} className="btn btn-danger btn-sm">
            Salir
          </button>
        </div>
      </div>

      {/* Secciones: chips siempre visibles (scroll horizontal en celular) */}
      <div className="card-shadow overflow-hidden rounded-3xl bg-gradient-to-b from-slate-900 to-jac-blue-dark p-2.5 text-white">
        <div className="flex gap-1.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-2 lg:gap-1 lg:overflow-visible lg:pb-0">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              className={`side-link shrink-0 whitespace-nowrap lg:shrink lg:whitespace-normal ${
                section === item.id ? "side-link-active" : ""
              }`}
            >
              <span aria-hidden>{item.icon}</span>
              {item.label}
              {badge[item.id] !== undefined ? <span className="side-count">{badge[item.id]}</span> : null}
            </button>
          ))}
        </div>
        <p className="mt-2 hidden rounded-2xl bg-white/5 px-3 py-2 text-xs text-slate-300 lg:block">
          Sesión iniciada como <span className="font-mono font-bold text-white">{usuario}</span>. Todos los cambios se
          guardan en la base de datos y quedan en el historial.
        </p>
      </div>

      {/* Contenido */}
      {section === "todos" || section === "afiliados" || section === "desafiliados" ? (
        <AdminTable rows={rows} scope={section} />
      ) : null}

      {section === "agregar" ? (
        <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-xl font-black text-slate-900">Agregar afiliado al libro virtual</h2>
          <p className="mt-1 text-sm text-slate-600">
            La edad y el tiempo de residencia se calculan con las fechas. El registro queda guardado en la base de datos
            y en el historial.
          </p>
          <div className="mt-6">
            <AffiliateForm />
          </div>
        </div>
      ) : null}

      {section === "solicitudes" ? <SolicitudesPanel items={solicitudes} /> : null}

      {section === "certificados" ? (
        <div className="card-shadow overflow-hidden rounded-3xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-4">
            <h2 className="text-lg font-black text-slate-900">Cartas y certificados emitidos</h2>
            <p className="text-xs text-slate-500">Registro de cada descarga desde el portal de afiliados o desde el panel.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-100 text-left text-[11px] font-bold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2">Fecha</th>
                  <th className="px-3 py-2">Afiliado</th>
                  <th className="px-3 py-2">Cédula</th>
                  <th className="px-3 py-2">Documento</th>
                  <th className="px-3 py-2">Estado</th>
                  <th className="px-3 py-2">Código</th>
                  <th className="px-3 py-2">Origen</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-t border-slate-100">
                    <td className="whitespace-nowrap px-3 py-2 text-slate-600">{fmtDateTime(log.createdAt)}</td>
                    <td className="px-3 py-2 font-bold text-slate-800">{log.nombre}</td>
                    <td className="px-3 py-2 text-slate-600">{log.documento}</td>
                    <td className="px-3 py-2 text-xs font-semibold">{log.estado ? certificateInfo(log.estado).title : "Documento registrado"}</td>
                    <td className="px-3 py-2 text-xs font-black">{log.estado || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{log.codigoVerificacion}</td>
                    <td className="px-3 py-2 text-xs font-bold">{log.origen}</td>
                    <td className="px-3 py-2">
                      <a href={`/api/certificado?id=${log.affiliateId}`} target="_blank" rel="noopener noreferrer" className="btn btn-success btn-sm">
                        PDF
                      </a>
                    </td>
                  </tr>
                ))}
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                      Aún no se han emitido cartas ni certificados.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {section === "historial" ? (
        <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-black text-slate-900">Historial general de cambios</h2>
          <p className="mb-4 text-xs text-slate-500">Registros, cambios de estado, ediciones, importaciones y eliminaciones.</p>
          <HistoryList items={history} showName />
        </div>
      ) : null}

      {section === "resumen" ? (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              { label: "Registros totales", value: counts.total, tone: "bg-white text-jac-blue", go: "todos" as SectionId },
              { label: "Afiliados activos", value: counts.activos, tone: "bg-jac-green text-white", go: "afiliados" as SectionId },
              { label: "Desafiliados / retirados", value: counts.inactivos, tone: "bg-jac-red text-white", go: "desafiliados" as SectionId },
              { label: "Solicitudes pendientes", value: counts.pendientes, tone: "bg-jac-yellow text-slate-900", go: "solicitudes" as SectionId },
            ].map((card) => (
              <button
                key={card.label}
                type="button"
                onClick={() => go(card.go)}
                className={`card-shadow rounded-2xl border border-slate-200 p-4 text-left transition hover:-translate-y-0.5 ${card.tone}`}
              >
                <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">{card.label}</p>
                <p className="text-3xl font-black">{card.value}</p>
              </button>
            ))}
          </div>

          <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-black text-slate-900">Composición del libro</p>
            <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-slate-100">
              <div className="bg-jac-green" style={{ width: `${counts.total ? (counts.activos / counts.total) * 100 : 0}%` }} />
              <div className="bg-jac-red" style={{ width: `${counts.total ? (counts.desafiliados / counts.total) * 100 : 0}%` }} />
              <div className="bg-amber-500" style={{ width: `${counts.total ? (counts.retirados / counts.total) * 100 : 0}%` }} />
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
              <span>🟢 Activos {counts.activos}</span>
              <span>🔴 Desafiliados {counts.desafiliados}</span>
              <span>🟠 Retirados {counts.retirados}</span>
              <span>📄 Documentos emitidos {counts.certificados}</span>
            </div>
          </div>

          <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="font-black text-slate-900">Actividad reciente</p>
              <button type="button" onClick={() => go("historial")} className="btn btn-ghost btn-sm">
                Ver todo
              </button>
            </div>
            <div className="mt-3">
              <HistoryList items={history.slice(0, 6)} showName />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

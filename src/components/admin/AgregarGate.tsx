"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { Affiliate, Solicitud } from "@/db/schema";
import { LoginForm } from "@/components/admin/LoginForm";
import { AdminTable } from "@/components/admin/AdminTable";
import { AffiliateForm } from "@/components/admin/AffiliateForm";
import { AffiliateRecord } from "@/components/admin/AffiliateRecord";
import { SolicitudesPanel } from "@/components/admin/SolicitudesPanel";
import { adminFetch, clearAccessToken, getAccessToken } from "@/lib/client-session";
import type { ClientSession } from "@/lib/session-types";

type Section = "afiliados" | "desafiliados" | "agregar" | "solicitudes";
type Props = { alreadyAuthenticated: boolean; rows: Affiliate[]; solicitudes: Solicitud[]; usuario?: string; initialSection?: string };

const options = [
  {
    id: "afiliados" as const,
    title: "AFILIADOS",
    text: "Ver todos los afiliados activos del libro virtual.",
    image: "/images/icono-afiliados.png",
    tone: "from-emerald-50 to-white border-emerald-200 text-jac-green",
    badge: "bg-jac-green/10 text-jac-green",
    badgeText: "Libro activo",
    grayscale: false,
  },
  {
    id: "desafiliados" as const,
    title: "DESAFILIADOS",
    text: "Personas que estuvieron afiliadas y hoy están desafiliadas o retiradas.",
    image: "/images/icono-afiliados.png",
    tone: "from-rose-50 to-white border-rose-200 text-jac-red",
    badge: "bg-jac-red/10 text-jac-red",
    badgeText: "Libro inactivo",
    grayscale: true,
  },
  {
    id: "agregar" as const,
    title: "AGREGAR AFILIADOS",
    text: "Registrar una nueva persona en el libro virtual de afiliados.",
    image: "/images/icono-admin.png",
    tone: "from-blue-50 to-white border-blue-200 text-jac-blue",
    badge: "bg-jac-blue/10 text-jac-blue",
    badgeText: "Nuevo registro",
    grayscale: false,
  },
];

function isSection(value?: string): value is Section {
  return value === "solicitudes" || options.some(item => item.id === value);
}

/** Una zona de gestión autenticada que no depende de cookies ni de almacenamiento habilitado. */
export function AgregarGate({ alreadyAuthenticated, rows: initialRows, solicitudes: initialSolicitudes, usuario, initialSection }: Props) {
  const [approved, setApproved] = useState(alreadyAuthenticated);
  const [restoring, setRestoring] = useState(!alreadyAuthenticated);
  const [activeUser, setActiveUser] = useState(usuario ?? "");
  const [rows, setRows] = useState(initialRows);
  const [solicitudes, setSolicitudes] = useState(initialSolicitudes);
  const [section, setSection] = useState<Section | null>(isSection(initialSection) ? initialSection : null);
  const [selected, setSelected] = useState<Affiliate | null>(null);
  const [notice, setNotice] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [pending, setPending] = useState(false);

  const loadRows = useCallback(async () => {
    setPending(true);
    try {
      const response = await adminFetch("/api/affiliates");
      const json = await response.json() as { ok: boolean; data?: Affiliate[]; message?: string };
      const solicitudesResponse = await adminFetch("/api/solicitudes");
      const solicitudesJson = await solicitudesResponse.json().catch(() => ({})) as { ok?: boolean; data?: Solicitud[] };
      if (response.status === 401) {
        setApproved(false);
        setRows([]);
        setSelected(null);
        setSolicitudes([]);
        throw new Error("Su sesión finalizó. Ingrese nuevamente para proteger la información.");
      }
      if (!response.ok || !json.ok || !json.data) throw new Error(json.message ?? "No fue posible cargar los registros.");
      setRows(json.data);
      if (solicitudesResponse.ok && solicitudesJson.ok && solicitudesJson.data) setSolicitudes(solicitudesJson.data);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No fue posible conectar con la base de datos.");
    } finally { setPending(false); }
  }, []);

  const activate = useCallback(async (session: ClientSession) => {
    setApproved(true);
    setActiveUser(session.usuario);
    setRestoring(false);
    setNotice("");
    await loadRows();
  }, [loadRows]);

  // Recuperación por pestaña tras una navegación o recarga. No envía el token en la URL.
  useEffect(() => {
    if (!getAccessToken()) { setRestoring(false); return; }
    let active = true;
    void adminFetch("/api/admin/session")
      .then(async response => {
        const session = await response.json() as ClientSession;
        if (!active) return;
        if (!response.ok || !session.authenticated) {
          if (!alreadyAuthenticated) setApproved(false);
          return;
        }
        setApproved(true);
        setActiveUser(session.usuario);
        await loadRows();
      })
      .catch(() => { if (active) setNotice("No se pudo recuperar el acceso. Revise su conexión."); })
      .finally(() => { if (active) setRestoring(false); });
    return () => { active = false; };
  }, [alreadyAuthenticated, loadRows]);

  function open(next: Section | null) {
    setSection(next);
    setSelected(null);
    setNotice("");
    window.history.replaceState(null, "", next ? `/agregar?vista=${next}` : "/agregar");
    if (next) requestAnimationFrame(() => document.getElementById("gestion-contenido")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function saved(affiliate: Affiliate) {
    const next = affiliate.estado === "ACTIVO" ? "afiliados" : "desafiliados";
    open(next);
    setRows(previous => [affiliate, ...previous.filter(row => row.id !== affiliate.id)]);
    setNotice(`${affiliate.nombreAfiliado}: cambios guardados. Ahora aparece en ${affiliate.estado === "ACTIVO" ? "Afiliados" : "Desafiliados"} (${affiliate.estado}). Su información e historial se conservan.`);
    void loadRows();
  }

  async function logout() {
    setSigningOut(true);
    try {
      const response = await adminFetch("/api/admin/logout", { method: "POST" });
      if (!response.ok) throw new Error("No fue posible cerrar la sesión. Intente nuevamente.");
      clearAccessToken();
      setApproved(false);
      setRows([]);
      setSolicitudes([]);
      setActiveUser("");
      setSelected(null);
      setSection(null);
      setNotice("");
      window.history.replaceState(null, "", "/agregar");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Error de conexión."); }
    finally { setSigningOut(false); }
  }

  if (restoring) {
    return (
      <div role="status" className="mx-auto flex max-w-md items-center justify-center gap-3 rounded-3xl bg-white p-8 font-bold text-jac-blue shadow-xl">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-jac-blue/20 border-t-jac-blue" /> Recuperando su acceso…
      </div>
    );
  }

  if (!approved) {
    return (
      <div className="card-shadow mx-auto max-w-md overflow-hidden rounded-3xl bg-white">
        <div className="bg-gradient-to-r from-slate-900 to-jac-blue-dark px-6 py-5 text-center text-white">
          <Image src="/images/icono-admin.png" alt="" width={72} height={72} className="mx-auto rounded-2xl bg-white p-1" />
          <h2 className="mt-2 text-xl font-black">Agregar afiliado</h2>
          <p className="text-xs text-slate-300">Ingrese una sola vez para acceder a las tres opciones</p>
        </div>
        <div className="space-y-4 p-6">
          {notice ? <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{notice}</p> : null}
          <LoginForm onSuccess={activate} />
        </div>
      </div>
    );
  }

  const pendientes = solicitudes.filter(item => item.estado === "PENDIENTE").length;

  return (
    <div className="space-y-6">
      {/* Esquina superior izquierda: solicitudes y actualizaciones enviadas por los afiliados */}
      <div className="flex items-start justify-start">
        <button type="button" onClick={() => open("solicitudes")} aria-pressed={section === "solicitudes"} className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black shadow-sm transition hover:-translate-y-0.5 sm:text-sm ${section === "solicitudes" ? "border-jac-yellow bg-jac-yellow text-slate-900 ring-2 ring-jac-yellow/60" : "border-slate-200 bg-white text-slate-700 hover:border-jac-blue hover:text-jac-blue"}`}>
          <Image src="/images/icono-solicitudes.png" alt="" width={24} height={24} className="rounded-md" />
          Solicitudes de afiliados
          {pendientes > 0 ? <span className="rounded-full bg-jac-red px-2 py-0.5 text-[10px] font-black text-white">{pendientes} nuevas</span> : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">al día</span>}
        </button>
      </div>

      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 rounded-3xl border border-emerald-200 bg-emerald-50 px-5 py-4 sm:flex-row">
        <div className="text-center sm:text-left">
          <p className="text-sm font-black uppercase tracking-wide text-emerald-700">✓ Acceso concedido</p>
          <p className="mt-0.5 text-sm text-emerald-800">Su sesión está activa. Use las tres opciones sin volver a ingresar la contraseña.</p>
          {activeUser ? <p className="mt-1 text-xs text-emerald-700/80">Usuario: {activeUser}</p> : null}
        </div>
        <button type="button" onClick={() => void logout()} disabled={signingOut} className="btn btn-outline btn-sm shrink-0">{signingOut ? "Cerrando…" : "Cerrar sesión"}</button>
      </div>

      <div className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-3">
        {options.map(option => {
          const count = option.id === "agregar" ? null : rows.filter(row => option.id === "afiliados" ? row.estado === "ACTIVO" : row.estado !== "ACTIVO").length;
          return (
            <button key={option.id} type="button" aria-pressed={section === option.id} aria-controls="gestion-contenido" onClick={() => open(option.id)} className={`card-shadow group flex cursor-pointer flex-col items-center rounded-3xl border bg-gradient-to-b p-6 text-center transition hover:-translate-y-1 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-jac-yellow ${option.tone} ${section === option.id ? "ring-4 ring-jac-yellow/80" : ""}`}>
              <span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest ${option.badge}`}>{option.badgeText}{count !== null ? ` · ${count}` : ""}</span>
              <Image src={option.image} alt="" width={120} height={120} className={`mt-3 h-28 w-28 object-contain transition group-hover:scale-105 ${option.grayscale ? "opacity-70 saturate-0" : ""}`} />
              <span className="mt-3 text-xl font-black tracking-tight">{option.title}</span>
              <span className="mt-1 text-xs text-slate-600">{option.text}</span>
              <span className={`btn btn-sm mt-4 ${section === option.id ? "btn-primary" : "btn-outline"}`}>{section === option.id ? "Abierto ✓" : "Abrir →"}</span>
            </button>
          );
        })}
      </div>

      <div id="gestion-contenido" className="min-w-0 scroll-mt-24 space-y-4" aria-live="polite" aria-busy={pending}>
        {section ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/20">
            <button type="button" onClick={() => open(null)} className="text-sm font-bold text-white hover:underline">← Volver a las opciones</button>
            <button type="button" onClick={() => void loadRows()} disabled={pending} className="btn btn-outline btn-sm">{pending ? "Actualizando…" : "↻ Actualizar datos"}</button>
          </div>
        ) : null}
        {notice ? <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{notice}</p> : null}

        {selected ? (
          <AffiliateRecord key={selected.id} affiliate={selected} onSaved={saved} onBack={() => setSelected(null)} />
        ) : section === "afiliados" || section === "desafiliados" ? (
          <AdminTable key={section} rows={rows} scope={section} onAdd={() => open("agregar")} onChanged={loadRows} onOpen={setSelected} />
        ) : section === "solicitudes" ? (
          <SolicitudesPanel items={solicitudes} />
        ) : section === "agregar" ? (
          <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5 sm:p-7">
            <h2 className="text-xl font-black text-slate-900">Agregar afiliados</h2>
            <p className="mb-6 mt-1 text-sm text-slate-600">Complete los datos y pulse “Agregar al libro virtual”. Se guardarán directamente en la base de datos.</p>
            <AffiliateForm onSaved={saved} onCancel={() => open(null)} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

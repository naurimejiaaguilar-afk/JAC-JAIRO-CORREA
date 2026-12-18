import type { Metadata } from "next";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { affiliateHistory, affiliates, certificateLogs, solicitudes } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { requireAdmin } from "@/lib/auth";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { JUNTA } from "@/lib/junta";

export const metadata: Metadata = { title: "Panel de administración" };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ seccion?: string; tab?: string }> };

export default async function AdminPage({ searchParams }: Props) {
  const session = await requireAdmin();
  await ensureSeed();
  const { seccion, tab } = await searchParams;

  const [rows, history, logs, solicitudesRows] = await Promise.all([
    db.select().from(affiliates).orderBy(desc(affiliates.consecutivo), desc(affiliates.id)).limit(2000),
    db.select().from(affiliateHistory).orderBy(desc(affiliateHistory.createdAt), desc(affiliateHistory.id)).limit(300),
    db.select().from(certificateLogs).orderBy(desc(certificateLogs.createdAt)).limit(300),
    db.select().from(solicitudes).orderBy(desc(solicitudes.createdAt)).limit(500),
  ]);

  return (
    <section className="mx-auto max-w-7xl px-4 py-6">
      <div className="card-shadow mb-6 flex flex-col gap-3 rounded-3xl bg-gradient-to-br from-slate-900 via-jac-blue-dark to-jac-blue p-5 text-white sm:flex-row sm:items-center sm:p-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-jac-yellow">
            {JUNTA.nombreCorto} · Panel de gestión
          </p>
          <h1 className="text-2xl font-black">Hola, {session.nombre || session.usuario}</h1>
          <p className="text-sm text-slate-200">Control total de la base de datos del libro virtual de afiliados.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <a href="/admin?seccion=agregar" className="btn btn-accent">
            + Agregar afiliado
          </a>
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-200 ring-1 ring-emerald-300/30">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" /> Conectado a la base de datos
          </span>
        </div>
      </div>

      <AdminDashboard
        rows={rows}
        history={history}
        logs={logs}
        solicitudes={solicitudesRows}
        initialSection={seccion ?? (tab === "agregar" ? "agregar" : "todos")}
        usuario={session.usuario}
      />
    </section>
  );
}

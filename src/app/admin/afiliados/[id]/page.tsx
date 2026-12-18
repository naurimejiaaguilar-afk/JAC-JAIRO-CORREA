import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { affiliateHistory, affiliates, certificateLogs, solicitudes } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { AffiliateForm } from "@/components/admin/AffiliateForm";
import { EstadoControl } from "@/components/admin/EstadoControl";
import { HistoryList } from "@/components/admin/HistoryList";
import { edadAfiliado, formatDate, tiempoDeResidencia, yearsAndMonths } from "@/lib/affiliates";
import { verificationCode } from "@/lib/verification";
import { certificateInfo } from "@/lib/certificate-kind";
import { TIPO_LABELS } from "@/lib/solicitudes";

export const metadata: Metadata = { title: "Ficha del afiliado" };
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function FichaAfiliadoPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const affiliateId = Number.parseInt(id, 10);
  if (!Number.isFinite(affiliateId)) notFound();

  const [affiliate] = await db.select().from(affiliates).where(eq(affiliates.id, affiliateId)).limit(1);
  if (!affiliate) notFound();

  const [history, logs, sols] = await Promise.all([
    db
      .select()
      .from(affiliateHistory)
      .where(eq(affiliateHistory.affiliateId, affiliateId))
      .orderBy(desc(affiliateHistory.createdAt), desc(affiliateHistory.id)),
    db
      .select()
      .from(certificateLogs)
      .where(eq(certificateLogs.affiliateId, affiliateId))
      .orderBy(desc(certificateLogs.createdAt))
      .limit(50),
    db.select().from(solicitudes).where(eq(solicitudes.affiliateId, affiliateId)).orderBy(desc(solicitudes.createdAt)),
  ]);

  const activo = affiliate.estado === "ACTIVO";
  const documentInfo = certificateInfo(affiliate.estado);
  const estadoTone = activo ? "bg-jac-green" : affiliate.estado === "DESAFILIADO" ? "bg-jac-red" : "bg-amber-500";

  return (
    <section className="mx-auto max-w-7xl px-4 py-6">
      <Link href="/admin?seccion=todos" className="btn btn-ghost btn-sm mb-4">
        ← Volver al panel
      </Link>

      {/* Encabezado de la ficha */}
      <div className="card-shadow overflow-hidden rounded-3xl border border-slate-200 bg-white">
        <div className={`h-2 ${estadoTone}`} />
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-2xl font-black text-white ${estadoTone}`}>
            {affiliate.nombreAfiliado
              .split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0])
              .join("")}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-black uppercase text-slate-900 sm:text-2xl">{affiliate.nombreAfiliado}</h1>
            <p className="text-sm text-slate-600">
              C.C. {affiliate.numeroIdentificacion} {affiliate.lugarExpedicion ? `de ${affiliate.lugarExpedicion}` : ""} ·
              Consecutivo {affiliate.consecutivo ?? "—"} · Folio {affiliate.folio || "—"}
            </p>
            <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-black text-white ${estadoTone}`}>
              {affiliate.estado}
            </span>
          </div>
          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <a href={`/api/certificado?id=${affiliate.id}&tipo=${documentInfo.kind}&descargar=1`} className="btn btn-success">
              {documentInfo.downloadLabel}
            </a>
            <a href={`/api/certificado?id=${affiliate.id}&tipo=${documentInfo.kind}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
              Ver PDF
            </a>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-px border-t border-slate-200 bg-slate-200 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Fecha de afiliación", value: formatDate(affiliate.fechaAfiliacion) },
            { label: activo ? "Antigüedad" : "Fecha de retiro", value: activo ? yearsAndMonths(affiliate.fechaAfiliacion, undefined) : formatDate(affiliate.fechaRetiro) },
            { label: "Fecha de reintegro", value: formatDate(affiliate.fechaReintegro) },
            { label: "Edad", value: edadAfiliado(affiliate.fechaNacimiento) },
            { label: "T. de residencia", value: tiempoDeResidencia(affiliate) },
            { label: "Código verificación", value: verificationCode(affiliate) },
          ].map((item) => (
            <div key={item.label} className="bg-white px-4 py-3">
              <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{item.label}</dt>
              <dd className="truncate font-black text-slate-900">{item.value || "—"}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-lg font-black text-slate-900">Modificar información</h2>
            <p className="mb-5 text-xs text-slate-500">Cada cambio queda registrado en el historial con su usuario.</p>
            <AffiliateForm affiliate={affiliate} />
          </div>
        </div>

        <div className="space-y-6">
          <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-black text-slate-900">Cambiar estado de afiliación</h2>
            <p className="mb-4 text-xs text-slate-500">Afiliar, desafiliar, retirar o reintegrar.</p>
            <EstadoControl affiliateId={affiliate.id} estadoActual={affiliate.estado} nombre={affiliate.nombreAfiliado} />
          </div>

          <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-lg font-black text-slate-900">Historial del afiliado</h2>
            <HistoryList items={history} />
          </div>

          <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-black text-slate-900">Documentos emitidos ({logs.length})</h2>
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {logs.map((log) => (
                <li key={log.id} className="flex items-center justify-between py-2">
                  <span className="text-slate-600">
                    {new Date(log.createdAt).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}
                  </span>
                  <span className="text-xs font-bold">
                    {log.estado} · {log.origen}
                  </span>
                </li>
              ))}
              {logs.length === 0 ? <li className="py-3 text-slate-500">Sin descargas registradas.</li> : null}
            </ul>
          </div>

          {sols.length > 0 ? (
            <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-black text-slate-900">Solicitudes del afiliado</h2>
              <ul className="mt-3 space-y-3 text-sm">
                {sols.map((item) => (
                  <li key={item.id} className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-xs font-black text-jac-blue">
                      {TIPO_LABELS[item.tipo] ?? item.tipo} · {item.estado}
                    </p>
                    <p className="text-slate-700">{item.mensaje}</p>
                  </li>
                ))}
              </ul>
              <Link href="/admin?seccion=solicitudes" className="btn btn-outline btn-sm mt-3">
                Gestionar solicitudes
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

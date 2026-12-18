import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { AffiliateForm } from "@/components/admin/AffiliateForm";
import { JUNTA } from "@/lib/junta";

export const metadata: Metadata = { title: "Nuevo afiliado" };
export const dynamic = "force-dynamic";

export default async function NuevoAfiliadoPage() {
  await requireAdmin();

  return (
    <section className="mx-auto max-w-3xl px-4 py-8">
      <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-black text-slate-900">Agregar afiliado</h1>
        <p className="mt-1 text-sm text-slate-600">
          Registro en el libro virtual de la {JUNTA.nombreCorto}. Los campos con * son obligatorios; la edad y el tiempo
          de residencia se calculan automáticamente.
        </p>
        <div className="mt-6">
          <AffiliateForm />
        </div>
        <p className="mt-6 text-sm">
          <Link className="btn btn-ghost btn-sm" href="/admin">
            ← Volver al panel
          </Link>
        </p>
      </div>
    </section>
  );
}

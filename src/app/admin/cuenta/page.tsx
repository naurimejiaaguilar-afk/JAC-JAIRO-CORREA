import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { PasswordForm } from "@/components/admin/PasswordForm";
import { JUNTA } from "@/lib/junta";

export const metadata: Metadata = { title: "Mi cuenta" };
export const dynamic = "force-dynamic";

export default async function CuentaAdminPage() {
  const session = await requireAdmin();

  return (
    <section className="mx-auto max-w-xl px-4 py-8">
      <div className="card-shadow rounded-3xl border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-black text-slate-900">Mi cuenta</h1>
        <p className="mt-1 text-sm text-slate-600">
          {JUNTA.nombreCorto} · Usuario: <span className="font-mono font-bold">{session.usuario}</span>
        </p>
        <div className="mt-6">
          <PasswordForm />
        </div>
        <p className="mt-6 text-sm">
          <Link className="btn btn-outline btn-sm" href="/admin">
            ← Volver al panel
          </Link>
        </p>
      </div>
    </section>
  );
}

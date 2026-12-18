import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ensureSeed } from "@/db/seed";
import { getSession } from "@/lib/auth";
import { LoginForm } from "@/components/admin/LoginForm";
import { JUNTA } from "@/lib/junta";

export const metadata: Metadata = { title: "Acceso administrador" };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  await ensureSeed();
  const session = await getSession();
  if (session) redirect("/admin");

  return (
    <section className="relative isolate min-h-[80vh] overflow-hidden px-4 py-12">
      <div className="absolute inset-0 -z-20 bg-cover bg-center" style={{ backgroundImage: "url('/images/comunidad.jpg')" }} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-950/95 via-jac-blue-dark/92 to-slate-900/95" />

      <div className="mx-auto max-w-md">
        <div className="card-shadow overflow-hidden rounded-3xl bg-white">
          <div className="bg-gradient-to-r from-slate-900 to-jac-blue-dark px-6 py-6 text-center text-white">
            <Image src="/images/icono-admin.png" alt="" width={96} height={96} className="mx-auto rounded-3xl bg-white p-1" />
            <h1 className="mt-3 text-2xl font-black">Administrador</h1>
            <p className="text-sm text-slate-300">{JUNTA.nombreCorto} · acceso restringido</p>
          </div>
          <div className="p-6 sm:p-8">
            <LoginForm />
            <p className="mt-5 rounded-2xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
              🔒 Solo para miembros autorizados de la Junta Directiva. Las credenciales son personales; si olvidó su
              contraseña comuníquese con otro administrador.
            </p>
            <div className="mt-5 grid gap-2">
              <Link href="/afiliados" className="btn btn-outline w-full">
                Soy afiliado: consultar mi certificado
              </Link>
              <Link href="/" className="btn btn-ghost w-full">
                Volver al inicio
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

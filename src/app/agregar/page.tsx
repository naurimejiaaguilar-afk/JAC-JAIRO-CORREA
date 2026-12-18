import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { affiliates, solicitudes } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { getSession } from "@/lib/auth";
import { AgregarGate } from "@/components/admin/AgregarGate";
import { JUNTA } from "@/lib/junta";

export const metadata: Metadata = {
  title: "Gestión de afiliados",
  description: "Un único acceso para consultar afiliados, desafiliados y registrar nuevas personas.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ vista?: string }> };

export default async function AgregarPage({ searchParams }: Props) {
  const [session, { vista }] = await Promise.all([getSession(), searchParams]);
  await ensureSeed();

  // Los datos privados nunca se envían al navegador sin una sesión firmada válida.
  const [rows, requests] = session
    ? await Promise.all([
        db.select().from(affiliates).orderBy(desc(affiliates.consecutivo), desc(affiliates.id)),
        db.select().from(solicitudes).orderBy(desc(solicitudes.createdAt)).limit(500),
      ])
    : [[], []];

  return (
    <section className="relative isolate min-h-[80vh] overflow-hidden px-4 py-10">
      <div className="absolute inset-0 -z-20 bg-cover bg-center" style={{ backgroundImage: "url('/images/hero.jpg')" }} />
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-950/90 via-jac-blue-dark/88 to-slate-950/90" />

      <div className="mx-auto max-w-7xl">
        <div className="mb-6 text-center text-white">
          <p className="text-[11px] font-bold uppercase tracking-widest text-jac-yellow">{JUNTA.nombreCorto}</p>
          <h1 className="text-3xl font-black sm:text-4xl">Gestión de afiliados</h1>
        </div>
        <AgregarGate
          key={session?.sub ?? "guest"}
          alreadyAuthenticated={Boolean(session)}
          rows={rows}
          solicitudes={requests}
          usuario={session?.usuario}
          initialSection={vista}
        />
        <p className="mt-6 text-center text-xs text-slate-300">
          Afiliados, desafiliados y nuevos registros en un solo lugar.{" "}
          <Link href="/" className="font-bold text-white underline hover:text-jac-yellow">Volver al inicio</Link>
        </p>
      </div>
    </section>
  );
}

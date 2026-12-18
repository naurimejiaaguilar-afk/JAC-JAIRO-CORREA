import Image from "next/image";
import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliates } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { getSession } from "@/lib/auth";
import { HomePanel } from "@/components/home/HomePanel";
import { JUNTA } from "@/lib/junta";

export const dynamic = "force-dynamic";

export const metadata = { title: "Consulta tu estado · Plataforma virtual de afiliados" };

export default async function HomePage() {
  await ensureSeed();
  const session = await getSession();

  const [activos] = await db.select({ value: count() }).from(affiliates).where(eq(affiliates.estado, "ACTIVO"));
  const [total] = await db.select({ value: count() }).from(affiliates);

  return (
    <>
      <section className="relative isolate overflow-hidden">
        <Image src="/images/hero.jpg" alt={`Barrio de la ${JUNTA.nombreCorto}`} fill priority sizes="100vw" className="absolute inset-0 -z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-jac-blue-dark/95 via-slate-900/88 to-slate-950/95" />

        <div className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:pt-14">
          <header className="mb-8 text-center text-white">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-widest ring-1 ring-white/25">
              <span className="h-2 w-2 rounded-full bg-jac-yellow" /> Plataforma virtual oficial
            </span>
            <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">{JUNTA.nombreCorto}</h1>
            <p className="mx-auto mt-3 max-w-2xl text-base text-slate-200 sm:text-lg">
              Consulte su estado en el libro virtual y descargue el documento que le corresponde.
            </p>
          </header>

          <HomePanel isAdmin={Boolean(session)} />

          <dl className="mx-auto mt-8 grid max-w-3xl grid-cols-3 gap-3 text-center text-white">
            {[
              { label: "Afiliados activos", value: Number(activos?.value ?? 0) },
              { label: "Registros en el libro", value: Number(total?.value ?? 0) },
              { label: "Disponible", value: "24/7" },
            ].map(item => (
              <div key={item.label} className="rounded-2xl bg-white/10 px-3 py-3 ring-1 ring-white/15">
                <p className="text-2xl font-black">{item.value}</p>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">{item.label}</p>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12">
        <div className="relative overflow-hidden rounded-3xl">
          <Image src="/images/comunidad.jpg" alt="Asamblea comunitaria" width={1600} height={700} className="h-64 w-full object-cover sm:h-72" />
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-slate-950/90 via-slate-900/40 to-transparent p-6 text-white">
            <p className="text-[11px] font-bold uppercase tracking-widest text-jac-yellow">{JUNTA.versiculo}</p>
            <p className="text-2xl font-black">{JUNTA.lema.charAt(0) + JUNTA.lema.slice(1).toLowerCase()}</p>
            <p className="text-sm text-slate-200">{JUNTA.municipio} · {JUNTA.departamento}</p>
          </div>
        </div>
      </section>
    </>
  );
}

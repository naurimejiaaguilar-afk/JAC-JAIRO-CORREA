import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ConsultaClient } from "@/components/ConsultaClient";
import { VerificarCertificado } from "@/components/afiliados/VerificarCertificado";
import { SolicitudForm } from "@/components/afiliados/SolicitudForm";
import { JUNTA } from "@/lib/junta";

export const metadata: Metadata = {
  title: "Desafiliados · Carta de desafiliación",
  description: `Consulte con su cédula y descargue su carta de desafiliación de la ${JUNTA.nombreCorto}, sin usuario ni contraseña.`,
};

type Props = { searchParams: Promise<{ documento?: string }> };

export default async function DesafiliadosPage({ searchParams }: Props) {
  const { documento = "" } = await searchParams;
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-rose-950 to-red-800 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 lg:grid-cols-[1fr_1.05fr] lg:py-14">
          <div>
            <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest ring-1 ring-white/25">Desafiliados · Acceso público</span>
            <h1 className="mt-3 text-3xl font-black leading-tight sm:text-4xl">Descargue su carta de desafiliación</h1>
            <p className="mt-3 max-w-lg text-rose-100">Si estuvo afiliado y su registro está desafiliado o retirado, ingrese su número de cédula y obtenga la carta con la fecha de retiro registrada en la {JUNTA.nombreCorto}.</p>
            <div className="mt-6 hidden items-center gap-4 lg:flex">
              <Image src="/images/icono-desafiliados.png" alt="Documento de desafiliación" width={140} height={140} className="rounded-3xl bg-white p-1 shadow-xl" />
              <ul className="space-y-2 text-sm text-rose-50"><li>✓ Solo necesita su cédula</li><li>✓ Carta en PDF con fecha de retiro</li><li>✓ Código para verificar el documento</li></ul>
            </div>
          </div>
          <div className="card-shadow rounded-3xl bg-white p-5 text-slate-900 sm:p-6">
            <h2 className="mb-3 text-lg font-black">Consultar y descargar mi carta</h2>
            <ConsultaClient mode="desafiliados" initialDocumento={documento} showPortalLink />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-10">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { step: "01", title: "Ingrese su cédula", text: "La consulta busca únicamente el registro asociado al número indicado." },
            { step: "02", title: "Revise su estado", text: "Confirme su nombre, estado y fecha de retiro antes de descargar." },
            { step: "03", title: "Descargue su carta", text: "Guarde el PDF o ábralo en pantalla para imprimirlo o compartirlo." },
          ].map(item => <div key={item.step} className="rounded-3xl border border-slate-200 bg-white p-5"><span className="text-xs font-black tracking-widest text-jac-red">{item.step}</span><h3 className="mt-1 font-black text-slate-900">{item.title}</h3><p className="mt-1 text-sm text-slate-600">{item.text}</p></div>)}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-10 lg:grid-cols-2">
        <div id="verificar" className="card-shadow scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-jac-red">Autenticidad del documento</p>
          <h2 className="text-xl font-black text-slate-900">Verificar una carta o certificado</h2>
          <p className="mb-4 mt-1 text-sm text-slate-600">Escriba el código que aparece al pie del documento. La plataforma mostrará el estado al emitirlo y el estado actual del registro.</p>
          <VerificarCertificado />
        </div>
        <div id="solicitud" className="card-shadow scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-jac-blue">Atención de la Junta</p>
          <h2 className="text-xl font-black text-slate-900">¿Desea reintegrarse o corregir sus datos?</h2>
          <p className="mb-4 mt-1 text-sm text-slate-600">Seleccione el tipo de solicitud y envíela a la Junta Directiva. No necesita ingresar al panel administrativo.</p>
          <SolicitudForm initialDocumento={documento} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-6">
        <div className="flex flex-col items-start justify-between gap-4 rounded-3xl bg-white p-6 ring-1 ring-slate-200 sm:flex-row sm:items-center">
          <div><h2 className="font-black text-slate-900">¿Su afiliación sigue activa?</h2><p className="text-sm text-slate-600">En ese caso le corresponde el certificado de afiliación, no la carta de desafiliación.</p></div>
          <Link href="/afiliados" className="btn btn-primary shrink-0">Ir a Afiliados</Link>
        </div>
      </section>
    </>
  );
}

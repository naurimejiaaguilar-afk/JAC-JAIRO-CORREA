import type { Metadata } from "next";
import Image from "next/image";
import { ConsultaClient } from "@/components/ConsultaClient";
import { VerificarCertificado } from "@/components/afiliados/VerificarCertificado";
import { SolicitudForm } from "@/components/afiliados/SolicitudForm";
import { JUNTA } from "@/lib/junta";

export const metadata: Metadata = {
  title: "Portal de afiliados",
  description: `Consulte su afiliación y descargue su certificado de la ${JUNTA.nombreCorto}.`,
};

type Props = { searchParams: Promise<{ documento?: string }> };

const faqs = [
  {
    q: "¿Qué necesito para descargar mi certificado?",
    a: "Solo su número de cédula. Si está registrado en el libro virtual, el certificado se genera al instante en PDF.",
  },
  {
    q: "¿Cómo verifico una carta o un certificado?",
    a: "Cada documento incluye un código de verificación. Escríbalo en esta página y compare el nombre y el estado registrado. Si el trámite requiere firma, solicite validación a la Junta Directiva.",
  },
  {
    q: "Aparezco como desafiliado, ¿qué hago?",
    a: "Puede descargar su carta de desafiliación en la sección Desafiliados y enviar una solicitud de reintegro a la Junta Directiva.",
  },
  {
    q: "No aparezco registrado, ¿cómo me afilio?",
    a: "Acérquese al salón comunal con su cédula. Debe ser mayor de 14 años y residir en el territorio de la junta (Ley 2166 de 2021).",
  },
  {
    q: "¿Mis datos están protegidos?",
    a: "Sí. El público no puede ver listados de afiliados: cada persona solo consulta la información de su propia cédula.",
  },
];

export default async function AfiliadosPortalPage({ searchParams }: Props) {
  const { documento = "" } = await searchParams;

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-jac-blue to-jac-blue-dark text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 lg:grid-cols-[1fr_1.05fr] lg:py-14">
          <div>
            <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest ring-1 ring-white/25">
              Portal exclusivo de afiliados
            </span>
            <h1 className="mt-3 text-3xl font-black leading-tight sm:text-4xl">Su certificado de afiliación, en segundos</h1>
            <p className="mt-3 max-w-lg text-blue-100">
              Ingrese su número de cédula para validar su información, consultar su estado en el libro virtual y descargar
              su certificado de la {JUNTA.nombreCorto}.
            </p>
            <div className="mt-6 hidden items-center gap-4 lg:flex">
              <Image src="/images/icono-afiliados.png" alt="" width={140} height={140} className="drop-shadow-2xl" />
              <ul className="space-y-2 text-sm text-blue-50">
                <li>✓ Sin usuario ni contraseña</li>
                <li>✓ PDF oficial con código de verificación</li>
                <li>✓ Desde celular o computador</li>
              </ul>
            </div>
          </div>
          <div className="card-shadow rounded-3xl bg-white p-5 text-slate-900 sm:p-6">
            <p className="mb-3 text-lg font-black">Consultar y descargar</p>
            <ConsultaClient initialDocumento={documento} showPortalLink />
            <a href="/desafiliados" className="mt-4 block text-center text-sm font-bold text-jac-red hover:underline">¿Está desafiliado? Descargue aquí su carta de desafiliación →</a>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-12 lg:grid-cols-2">
        <div id="verificar" className="card-shadow scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-jac-blue">Autenticidad</p>
          <h2 className="text-xl font-black text-slate-900">Verificar una carta o certificado</h2>
          <p className="mb-4 mt-1 text-sm text-slate-600">
            ¿Recibió un certificado de la junta? Escriba el código que aparece al pie del documento.
          </p>
          <VerificarCertificado />
        </div>

        <div id="solicitud" className="card-shadow scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6">
          <p className="text-[11px] font-bold uppercase tracking-widest text-jac-green">Atención al afiliado</p>
          <h2 className="text-xl font-black text-slate-900">Enviar una solicitud a la Junta</h2>
          <p className="mb-4 mt-1 text-sm text-slate-600">
            Actualización de datos, reintegro, correcciones o desafiliación voluntaria.
          </p>
          <SolicitudForm initialDocumento={documento} />
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 pb-6">
        <h2 className="text-center text-2xl font-black text-slate-900">Preguntas frecuentes</h2>
        <div className="mt-6 space-y-3">
          {faqs.map((item) => (
            <details key={item.q} className="group rounded-2xl border border-slate-200 bg-white p-4 open:shadow-md">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-black text-slate-900">
                {item.q}
                <span className="text-jac-blue transition group-open:rotate-45">＋</span>
              </summary>
              <p className="mt-2 text-sm text-slate-600">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}

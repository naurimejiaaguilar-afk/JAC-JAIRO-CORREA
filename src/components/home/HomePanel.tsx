"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useState } from "react";
import { Modal } from "@/components/Modal";
import { ConsultaClient } from "@/components/ConsultaClient";
import { LoginForm } from "@/components/admin/LoginForm";

type Props = { isAdmin: boolean };

/**
 * Pantalla inicial: una sola consulta de estado con acceso público,
 * más el ingreso de administrador en una esquina superior del panel.
 */
export function HomePanel({ isAdmin }: Props) {
  const [adminOpen, setAdminOpen] = useState(false);
  const closeAdmin = useCallback(() => setAdminOpen(false), []);

  return (
    <>
      <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/10 shadow-2xl ring-1 ring-white/10 backdrop-blur-sm">
        <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-jac-yellow/10 blur-3xl" aria-hidden />

        {/* Esquina superior: acceso del administrador. sticky para que nunca quede bajo el encabezado. */}
        <div className="sticky top-14 z-30 flex justify-end px-4 pt-4 sm:px-6">
          {isAdmin ? (
            <Link href="/agregar" className="group inline-flex items-center gap-2 rounded-full bg-jac-yellow px-4 py-2 text-xs font-black uppercase tracking-wider text-slate-900 shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:brightness-105 sm:text-sm">
              <Image src="/images/icono-admin.png" alt="" width={22} height={22} className="rounded-md bg-white/90 p-0.5" />
              Administrador · ir al panel
            </Link>
          ) : (
            <button type="button" onClick={() => setAdminOpen(true)} className="group inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-black uppercase tracking-wider text-white transition hover:-translate-y-0.5 hover:border-white/50 hover:bg-white/20 sm:text-sm">
              <Image src="/images/icono-admin.png" alt="" width={22} height={22} className="rounded-md bg-white/90 p-0.5" />
              Administrador
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" className="opacity-80"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 118 0v3" strokeLinecap="round" /></svg>
            </button>
          )}
        </div>

        {/* Panel principal de consulta */}
        <div className="grid items-stretch gap-6 px-4 pb-8 sm:px-6 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10 lg:px-10 lg:pb-12">
          <div className="pt-4 text-center text-white lg:text-left">
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-jac-yellow">Libro virtual de afiliados</p>
            <h2 className="mt-3 text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.45rem]">
              CONSULTA<br className="hidden sm:block" /> TU ESTADO
            </h2>
            <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-slate-200 lg:mx-0">
              Ingresa tu número de cédula y verás todos tus datos registrados: estado, fechas y el documento que te
              corresponde, listo para descargar al instante.
            </p>

            <ul className="mx-auto mt-7 grid max-w-md gap-2.5 text-left text-sm text-slate-200 lg:mx-0">
              {[
                "Muestra nombre, estado, fechas y folio registrados",
                "Afiliado activo: certificado de afiliación en PDF",
                "Desafiliado o retirado: carta de desafiliación en PDF",
                "Cada documento trae código de verificación",
              ].map(item => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-jac-green text-[11px] font-black text-white">✓</span>
                  {item}
                </li>
              ))}
            </ul>

            <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-slate-200 ring-1 ring-white/15">
              <span className="h-2 w-2 rounded-full bg-emerald-400" /> Consulta pública · sin contraseña
            </p>
          </div>

          {/* Formulario */}
          <div className="rounded-3xl bg-white p-5 shadow-2xl shadow-black/25 sm:p-7">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-jac-blue/10 text-2xl">🪪</span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-jac-blue">Paso único</p>
                <p className="text-xl font-black text-slate-900">Escribe tu cédula</p>
              </div>
            </div>
            <ConsultaClient autoFocus showPortalLink />
          </div>
        </div>
      </section>

      {/* Accesos secundarios */}
      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link href="/afiliados" className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-jac-blue hover:shadow-lg">
          <Image src="/images/icono-afiliados.png" alt="" width={62} height={62} className="shrink-0" />
          <div>
            <p className="text-lg font-black text-jac-blue">Certificado de afiliación</p>
            <p className="text-sm text-slate-600">Ver detalle del trámite y verificar la autenticidad del documento.</p>
          </div>
          <span className="ml-auto text-2xl text-slate-300 transition group-hover:translate-x-1 group-hover:text-jac-blue">→</span>
        </Link>
        <Link href="/desafiliados" className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-jac-red hover:shadow-lg">
          <Image src="/images/icono-desafiliados.png" alt="" width={62} height={62} className="shrink-0" />
          <div>
            <p className="text-lg font-black text-jac-red">Carta de desafiliación</p>
            <p className="text-sm text-slate-600">Solicite su reintegro o corrija sus datos en la misma sección.</p>
          </div>
          <span className="ml-auto text-2xl text-slate-300 transition group-hover:translate-x-1 group-hover:text-jac-red">→</span>
        </Link>
      </section>

      <Modal open={adminOpen} onClose={closeAdmin} title="Administrador" subtitle="Acceso restringido · usuario y contraseña" tone="navy" icon={<Image src="/images/icono-admin.png" alt="" width={40} height={40} className="rounded-xl" />}>
        <LoginForm />
        <p className="mt-4 text-center text-xs text-slate-500">Solo para la Junta Directiva. La consulta de certificados y cartas es pública.</p>
      </Modal>
    </>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useState } from "react";
import { Modal } from "@/components/Modal";
import { ConsultaClient } from "@/components/ConsultaClient";
import { LoginForm } from "@/components/admin/LoginForm";

type Props = { isAdmin?: boolean };

export function AccessCards({ isAdmin = false }: Props) {
  const [open, setOpen] = useState<"afiliados" | "desafiliados" | "admin" | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const adminContent = <>
    <span className="access-badge bg-jac-yellow/20 text-jac-yellow">{isAdmin ? "Sesión activa" : "Acceso privado"}</span>
    <div className="relative mx-auto mt-2 h-36 w-36 rounded-3xl bg-white lg:h-40 lg:w-40"><Image src="/images/icono-admin.png" alt="" fill sizes="160px" className="rounded-3xl object-contain p-2 transition duration-300 group-hover:scale-105 group-hover:rotate-2" /></div>
    <p className="mt-3 text-center text-2xl font-black tracking-tight text-white md:text-xl lg:text-2xl">ADMINISTRADOR</p>
    <p className="mt-2 flex-1 text-center text-sm text-slate-300">{isAdmin ? "Continúe a la gestión de afiliados y desafiliados." : "Usuario y contraseña para gestionar la base de datos."}</p>
    <span className="btn btn-accent mt-5 w-full">{isAdmin ? "Ir al panel" : "Iniciar sesión"}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 118 0v3" strokeLinecap="round" /></svg></span>
  </>;

  return (
    <>
      <div className="grid items-stretch gap-5 md:grid-cols-3">
        <button type="button" onClick={() => setOpen("afiliados")} className="access-card group text-left" aria-haspopup="dialog">
          <span className="access-badge bg-jac-green/10 text-jac-green">Acceso público</span>
          <div className="relative mx-auto mt-2 h-36 w-36 lg:h-40 lg:w-40"><Image src="/images/icono-afiliados.png" alt="" fill sizes="160px" className="object-contain transition duration-300 group-hover:scale-105 group-hover:-rotate-2" /></div>
          <p className="mt-3 text-center text-2xl font-black tracking-tight text-jac-blue md:text-xl lg:text-2xl">AFILIADOS</p>
          <p className="mt-2 flex-1 text-center text-sm text-slate-600">Consulte con su cédula y descargue su certificado de afiliación.</p>
          <span className="btn btn-primary mt-5 w-full text-sm">Consultar mi certificado <span aria-hidden>→</span></span>
        </button>

        <button type="button" onClick={() => setOpen("desafiliados")} className="access-card group text-left" aria-haspopup="dialog">
          <span className="access-badge bg-jac-red/10 text-jac-red">Acceso público</span>
          <div className="relative mx-auto mt-2 h-36 w-36 lg:h-40 lg:w-40"><Image src="/images/icono-desafiliados.png" alt="" fill sizes="160px" className="object-contain transition duration-300 group-hover:scale-105 group-hover:-rotate-2" /></div>
          <p className="mt-3 text-center text-2xl font-black tracking-tight text-jac-red md:text-xl lg:text-2xl">DESAFILIADOS</p>
          <p className="mt-2 flex-1 text-center text-sm text-slate-600">Consulte con su cédula y descargue su carta de desafiliación.</p>
          <span className="btn btn-danger mt-5 w-full text-sm">Consultar mi carta <span aria-hidden>→</span></span>
        </button>

        {isAdmin ? <Link href="/agregar" className="access-card access-card-dark group text-left">{adminContent}</Link> : <button type="button" onClick={() => setOpen("admin")} className="access-card access-card-dark group text-left" aria-haspopup="dialog">{adminContent}</button>}
      </div>

      <Link href="/agregar" className="group mt-5 flex w-full items-center justify-center gap-3 rounded-3xl border-2 border-jac-yellow bg-jac-yellow px-6 py-4 text-center text-xl font-black uppercase tracking-wide text-slate-900 shadow-[0_18px_40px_-15px_rgba(255,212,0,0.5)] transition hover:-translate-y-0.5 hover:brightness-105">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="shrink-0"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
        Agregar afiliado
        <span className="hidden rounded-full bg-slate-900/90 px-3 py-1 text-[10px] font-bold normal-case tracking-normal text-jac-yellow sm:inline">Acceso de administrador</span>
      </Link>

      <Modal open={open === "afiliados"} onClose={close} title="Portal de afiliados" subtitle="Consulta y certificado de afiliación" icon={<Image src="/images/icono-afiliados.png" alt="" width={40} height={40} />}>
        <ConsultaClient showPortalLink autoFocus />
      </Modal>
      <Modal open={open === "desafiliados"} onClose={close} title="Desafiliados" subtitle="Carta de desafiliación · consulta pública" tone="red" icon={<Image src="/images/icono-desafiliados.png" alt="" width={40} height={40} />}>
        <ConsultaClient mode="desafiliados" showPortalLink autoFocus />
      </Modal>
      <Modal open={open === "admin"} onClose={close} title="Administrador" subtitle="Acceso restringido · usuario y contraseña" tone="navy" icon={<Image src="/images/icono-admin.png" alt="" width={40} height={40} className="rounded-xl" />}>
        <LoginForm />
        <p className="mt-4 text-center text-xs text-slate-500">Esta sección es solo para la Junta Directiva. La consulta de certificados y cartas es pública.</p>
      </Modal>
    </>
  );
}

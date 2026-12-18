"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { JacLogo } from "@/components/JacLogo";
import { JUNTA } from "@/lib/junta";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const inAdmin = pathname.startsWith("/admin") || pathname.startsWith("/agregar");
  const inAfiliados = pathname.startsWith("/afiliados");
  const inDesafiliados = pathname.startsWith("/desafiliados");

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
        <Link href="/" className="flex items-center gap-3">
          <JacLogo className="h-14 w-auto shrink-0 drop-shadow" />
          <span className="leading-tight">
            <span className="block text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Junta de Acción Comunal
            </span>
            <span className="block text-sm font-black uppercase text-jac-blue sm:text-base">{JUNTA.nombreCorto}</span>
          </span>
        </Link>

        <nav className="ml-auto hidden items-center gap-1 lg:flex">
          <Link
            href="/"
            className={`rounded-full px-3 py-2 text-sm font-bold transition ${
              pathname === "/" ? "text-jac-blue" : "text-slate-600 hover:text-jac-blue"
            }`}
          >
            Inicio
          </Link>
          <Link
            href="/afiliados"
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold transition ${
              inAfiliados ? "bg-jac-blue text-white shadow-lg shadow-jac-blue/25" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Image src="/images/icono-afiliados.png" alt="" width={24} height={24} />
            Afiliados
          </Link>
          <Link href="/desafiliados" className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold transition ${inDesafiliados ? "bg-jac-red text-white shadow-lg" : "text-slate-700 hover:bg-slate-100"}`}>
            <Image src="/images/icono-desafiliados.png" alt="" width={24} height={24} className="rounded-md" />
            Desafiliados
          </Link>
          <Link
            href="/agregar"
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold transition ${
              inAdmin ? "bg-slate-900 text-white shadow-lg" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <Image src="/images/icono-admin.png" alt="" width={24} height={24} className="rounded-md bg-white" />
            Administrador
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label="Abrir menú"
          className="ml-auto rounded-xl border border-slate-200 p-2 text-slate-700 lg:hidden"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" /> : <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />}
          </svg>
        </button>
      </div>

      {open ? (
        <nav className="grid gap-2 border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <Link href="/" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100">
            Inicio
          </Link>
          <Link href="/afiliados" onClick={() => setOpen(false)} className="btn btn-primary w-full justify-start">
            <Image src="/images/icono-afiliados.png" alt="" width={26} height={26} />
            Afiliados · consultar certificado
          </Link>
          <Link href="/desafiliados" onClick={() => setOpen(false)} className="btn btn-danger w-full justify-start">
            <Image src="/images/icono-desafiliados.png" alt="" width={26} height={26} className="rounded-md" />
            Desafiliados · carta de desafiliación
          </Link>
          <Link href="/agregar" onClick={() => setOpen(false)} className="btn btn-outline w-full justify-start">
            <Image src="/images/icono-admin.png" alt="" width={26} height={26} className="rounded-md" />
            Administrador
          </Link>
        </nav>
      ) : null}
    </header>
  );
}

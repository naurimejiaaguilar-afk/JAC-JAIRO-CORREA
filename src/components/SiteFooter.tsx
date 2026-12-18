import Link from "next/link";
import { JacLogo } from "@/components/JacLogo";
import { JUNTA } from "@/lib/junta";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div className="flex items-start gap-3">
          <JacLogo className="h-20 w-auto shrink-0" />
          <div className="text-sm text-slate-600">
            <p className="font-black uppercase text-slate-900">{JUNTA.nombreCorto}</p>
            <p className="mt-1">{JUNTA.lema.charAt(0) + JUNTA.lema.slice(1).toLowerCase()}</p>
            <p className="mt-1">
              {JUNTA.municipio} · {JUNTA.departamento}
            </p>
          </div>
        </div>
        <div className="text-sm">
          <p className="font-black text-slate-900">Consultas públicas</p>
          <ul className="mt-2 space-y-1 text-slate-600">
            <li>
              <Link className="hover:text-jac-blue" href="/afiliados">
                Consultar y descargar certificado
              </Link>
            </li>
            <li><Link className="hover:text-jac-red" href="/desafiliados">Descargar carta de desafiliación</Link></li>
            <li><Link className="hover:text-jac-blue" href="/desafiliados#verificar">Verificar carta o certificado</Link></li>
            <li>
              <Link className="hover:text-jac-blue" href="/afiliados#solicitud">
                Enviar solicitud a la Junta
              </Link>
            </li>
          </ul>
          <p className="mt-4 font-black text-slate-900">Administrador</p>
          <ul className="mt-2 space-y-1 text-slate-600">
            <li>
              <Link className="hover:text-jac-blue" href="/admin/login">
                Acceso con usuario y contraseña
              </Link>
            </li>
          </ul>
        </div>
        <div className="text-sm text-slate-600">
          <p className="font-black text-slate-900">Privacidad y seguridad</p>
          <p className="mt-2">
            Los afiliados solo consultan la información de su propia cédula. La base de datos completa es accesible
            únicamente por los administradores autenticados.
          </p>
          <p className="mt-3 text-xs text-slate-500">
            © {new Date().getFullYear()} {JUNTA.nombreCorto} · Libro virtual de afiliados
          </p>
        </div>
      </div>
    </footer>
  );
}

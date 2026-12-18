import Link from "next/link";
import type { AffiliateHistory } from "@/db/schema";

const ACCION: Record<string, { label: string; dot: string }> = {
  REGISTRO: { label: "Registro en el libro", dot: "bg-jac-blue" },
  ACTUALIZACION: { label: "Actualización de datos", dot: "bg-slate-500" },
  CAMBIO_ESTADO: { label: "Cambio de estado", dot: "bg-amber-500" },
  IMPORTACION: { label: "Importación Excel/CSV", dot: "bg-indigo-500" },
  ELIMINACION: { label: "Eliminación", dot: "bg-jac-red" },
};

function estadoColor(estado: string) {
  if (estado === "ACTIVO") return "bg-jac-green text-white";
  if (estado === "DESAFILIADO") return "bg-jac-red text-white";
  if (estado === "RETIRADO") return "bg-amber-500 text-white";
  return "bg-slate-200 text-slate-700";
}

type Props = { items: AffiliateHistory[]; showName?: boolean };

export function HistoryList({ items, showName = false }: Props) {
  if (items.length === 0) {
    return <p className="rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">Sin movimientos registrados.</p>;
  }

  return (
    <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
      {items.map((item) => {
        const meta = ACCION[item.accion] ?? { label: item.accion, dot: "bg-slate-400" };
        const date = new Date(item.createdAt);
        return (
          <li key={item.id} className="relative">
            <span className={`absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full ring-4 ring-white ${meta.dot}`} />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black text-slate-900">{meta.label}</span>
              {item.accion === "CAMBIO_ESTADO" && item.estadoAnterior ? (
                <span className="flex items-center gap-1 text-[10px] font-black">
                  <span className={`rounded px-1.5 py-0.5 ${estadoColor(item.estadoAnterior)}`}>{item.estadoAnterior}</span>→
                  <span className={`rounded px-1.5 py-0.5 ${estadoColor(item.estadoNuevo)}`}>{item.estadoNuevo}</span>
                </span>
              ) : null}
              <span className="text-xs text-slate-500">
                {date.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })} · {item.usuario}
              </span>
            </div>
            {showName ? (
              item.accion === "ELIMINACION" ? (
                <p className="text-xs font-bold uppercase text-slate-500">
                  {item.nombre} · C.C. {item.documento}
                </p>
              ) : (
                <Link href={`/admin/afiliados/${item.affiliateId}`} className="text-xs font-bold uppercase text-jac-blue hover:underline">
                  {item.nombre} · C.C. {item.documento}
                </Link>
              )
            ) : null}
            {item.detalle ? <p className="mt-0.5 text-sm text-slate-600">{item.detalle}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}

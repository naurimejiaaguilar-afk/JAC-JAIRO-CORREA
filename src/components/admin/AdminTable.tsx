"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { Affiliate } from "@/db/schema";
import { certificateInfo } from "@/lib/certificate-kind";
import { adminFetch, downloadWithSession } from "@/lib/client-session";
import { ESTADOS, edadAfiliado, formatDate, tiempoDeResidencia } from "@/lib/affiliates";

type Props = {
  rows: Affiliate[];
  scope?: "activos" | "inactivos" | "todos" | "afiliados" | "desafiliados";
  onAdd?: () => void;
  onChanged?: () => void | Promise<void>;
  onOpen?: (affiliate: Affiliate) => void;
};

const CSV_HEADERS = [
  "No. IDENTIFICACION",
  "FECHA DE AFILIACION",
  "ESTADO",
  "NOMBRE DEL AFILIADO",
  "LUGAR DE EXPEDICION DE DOCUMENTO",
  "FECHA DE NACIMIENTO",
  "T. DE RESIDENCIA",
  "FECHA DE RETIRO",
  "FECHA DE REINTEGRO",
  "No. CONSECUTIVO",
  "No. REGISTRO",
  "No. FOLIO",
  "OBSERVACION",
  "TELEFONO",
  "DIRECCION",
];

export function AdminTable({ rows, scope = "todos", onAdd, onChanged, onOpen }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [estado, setEstado] = useState("TODOS");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [importing, setImporting] = useState(false);

  const scoped = useMemo(() => {
    if (scope === "activos" || scope === "afiliados") return rows.filter((row) => row.estado === "ACTIVO");
    if (scope === "inactivos" || scope === "desafiliados") return rows.filter((row) => row.estado !== "ACTIVO");
    return rows;
  }, [rows, scope]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return scoped.filter((row) => {
      const matchEstado = estado === "TODOS" || row.estado === estado;
      const matchQuery =
        !needle ||
        row.nombreAfiliado.toLowerCase().includes(needle) ||
        row.numeroIdentificacion.toLowerCase().includes(needle) ||
        (row.folio ?? "").toLowerCase().includes(needle) ||
        (row.telefono ?? "").toLowerCase().includes(needle);
      return matchEstado && matchQuery;
    });
  }, [scoped, query, estado]);

  async function cambiarEstado(row: Affiliate, estadoNuevo: string) {
    if (estadoNuevo === row.estado) return;
    const pregunta =
      estadoNuevo === "ACTIVO"
        ? `Reintegrar a ${row.nombreAfiliado}. Motivo u observación (opcional):`
        : `Cambiar a ${estadoNuevo} a ${row.nombreAfiliado}. Motivo del retiro (opcional):`;
    const motivo = window.prompt(pregunta, "");
    if (motivo === null) return;
    setBusyId(row.id);
    setNotice("");
    try {
      const response = await adminFetch(`/api/affiliates/${row.id}/estado`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: estadoNuevo, motivo }),
      });
      const json = (await response.json()) as { ok: boolean; message?: string };
      setNotice(json.ok ? `${row.nombreAfiliado}: estado cambiado a ${estadoNuevo} (registrado en el historial).` : json.message ?? "Error al actualizar.");
      if (json.ok) { if (onChanged) await onChanged(); else router.refresh(); }
    } catch {
      setNotice("Error de conexión.");
    } finally {
      setBusyId(null);
    }
  }

  async function eliminar(row: Affiliate) {
    if (!window.confirm(`¿Eliminar del libro virtual a ${row.nombreAfiliado}?`)) return;
    setBusyId(row.id);
    setNotice("");
    try {
      const response = await adminFetch(`/api/affiliates/${row.id}`, { method: "DELETE" });
      const json = (await response.json()) as { ok: boolean; message?: string };
      setNotice(json.ok ? "Registro eliminado del libro virtual." : json.message ?? "Error al eliminar.");
      if (json.ok) { if (onChanged) await onChanged(); else router.refresh(); }
    } catch {
      setNotice("Error de conexión.");
    } finally {
      setBusyId(null);
    }
  }

  function exportarCsv() {
    const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const lines = [CSV_HEADERS.join(",")];
    for (const row of filtered) {
      lines.push(
        [
          row.numeroIdentificacion,
          formatDate(row.fechaAfiliacion),
          row.estado,
          row.nombreAfiliado,
          row.lugarExpedicion,
          formatDate(row.fechaNacimiento),
          row.tiempoResidencia,
          formatDate(row.fechaRetiro),
          formatDate(row.fechaReintegro),
          row.consecutivo ?? "",
          row.numeroRegistro ?? "",
          row.folio,
          row.observacion,
          row.telefono,
          row.direccion,
        ]
          .map(escape)
          .join(","),
      );
    }
    const blob = new Blob([`\uFEFF${lines.join("\n")}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download =
      scope === "activos" || scope === "afiliados"
        ? "afiliados.csv"
        : scope === "inactivos" || scope === "desafiliados"
          ? "desafiliados.csv"
          : "libro-virtual-afiliados.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importarCsv(file: File) {
    setImporting(true);
    setNotice("");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await adminFetch("/api/affiliates/import", { method: "POST", body: form });
      const json = (await response.json()) as { ok: boolean; inserted?: number; updated?: number; processed?: number; errors?: string[]; message?: string };
      if (!json.ok) {
        setNotice(json.message ?? "No fue posible importar el archivo.");
        return;
      }
      const errores = json.errors && json.errors.length > 0 ? ` Avisos: ${json.errors.join(" ")}` : "";
      setNotice(`Importación terminada. ${json.processed ?? ((json.inserted ?? 0) + (json.updated ?? 0))} filas guardadas; ${json.inserted ?? 0} nuevas y ${json.updated ?? 0} actualizadas.${errores}`);
      if (json.ok) { if (onChanged) await onChanged(); else router.refresh(); }
    } catch {
      setNotice("Error de conexión al importar.");
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const titulo =
    scope === "activos" || scope === "afiliados"
      ? "AFILIADOS ACTIVOS"
      : scope === "inactivos" || scope === "desafiliados"
        ? "DESAFILIADOS Y RETIRADOS"
        : "LIBRO VIRTUAL COMPLETO";

  return (
    <div className="space-y-4">
      <div className="card-shadow rounded-3xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 xl:flex-row xl:items-center">
          <div>
            <h2 className="text-lg font-black text-slate-900">{titulo}</h2>
            <p className="text-xs text-slate-500">
              {filtered.length} registro(s) · acceso completo de lectura, edición y descarga
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar documento, nombre, folio o teléfono"
              className="w-56 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-jac-blue"
            />
            {scope === "todos" || scope === "afiliados" || scope === "desafiliados" ? (
              <select
                value={estado}
                onChange={(event) => setEstado(event.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-jac-blue"
              >
                <option value="TODOS">Todos los estados</option>
                {ESTADOS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            ) : null}
            <button type="button" onClick={exportarCsv} className="btn btn-outline btn-sm">
              Exportar CSV
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} disabled={importing} className="btn btn-primary btn-sm">
              {importing ? "Importando…" : "Importar Excel/CSV"}
            </button>
            {onAdd ? (
              <button type="button" onClick={onAdd} className="btn btn-success btn-sm">+ Agregar afiliado</button>
            ) : (
              <Link href="/admin?seccion=agregar" className="btn btn-success btn-sm">+ Agregar afiliado</Link>
            )}
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importarCsv(file);
              }}
            />
          </div>
        </div>

        {notice ? (
          <p className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700">{notice}</p>
        ) : null}

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-100 text-left">
              <tr>
                {[
                  "No. Identificación",
                  "Nombre del afiliado",
                  "Lugar expedición",
                  "Afiliación",
                  "Nacimiento",
                  "Edad",
                  "T. residencia",
                  "Retiro",
                  "Consec.",
                  "Registro",
                  "Folio",
                  "Estado",
                  "Acciones",
                ].map((header) => (
                  <th key={header} className="whitespace-nowrap px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-3 py-8 text-center text-slate-500">
                    No hay registros que coincidan con la búsqueda.
                  </td>
                </tr>
              ) : null}
              {filtered.map((row) => (
                <tr key={row.id} className="border-t border-slate-200 hover:bg-slate-50">
                  <td className="whitespace-nowrap px-3 py-2 font-bold text-slate-800">{row.numeroIdentificacion}</td>
                  <td className="px-3 py-2 font-semibold uppercase text-slate-900">
                    {onOpen ? (
                      <button type="button" onClick={() => onOpen(row)} className="text-left font-semibold uppercase hover:text-jac-blue hover:underline">{row.nombreAfiliado}</button>
                    ) : (
                      <Link href={`/admin/afiliados/${row.id}`} className="hover:text-jac-blue hover:underline">{row.nombreAfiliado}</Link>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{row.lugarExpedicion || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDate(row.fechaAfiliacion) || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDate(row.fechaNacimiento) || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                    {edadAfiliado(row.fechaNacimiento) || "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{tiempoDeResidencia(row) || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDate(row.fechaRetiro) || "—"}</td>
                  <td className="px-3 py-2 text-center text-slate-600">{row.consecutivo ?? "—"}</td>
                  <td className="px-3 py-2 text-center text-slate-600">{row.numeroRegistro ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{row.folio || "—"}</td>
                  <td className="px-3 py-2">
                    <select
                      value={row.estado}
                      disabled={busyId === row.id}
                      onChange={(event) => void cambiarEstado(row, event.target.value)}
                      className={`rounded-lg border-0 px-2 py-1.5 text-xs font-black text-white ${
                        row.estado === "ACTIVO" ? "bg-jac-green" : row.estado === "DESAFILIADO" ? "bg-jac-red" : "bg-amber-500"
                      }`}
                    >
                      {ESTADOS.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <div className="flex items-center gap-1.5">
                      {onOpen ? (
                        <button type="button" onClick={() => onOpen(row)} className="btn btn-primary btn-sm">Ficha e historial</button>
                      ) : (
                        <Link href={`/admin/afiliados/${row.id}`} className="btn btn-primary btn-sm">Ficha e historial</Link>
                      )}
                      <button
                        type="button"
                        title={`${certificateInfo(row.estado).downloadLabel}: ${row.nombreAfiliado}`}
                        className={`btn btn-sm ${row.estado === "ACTIVO" ? "btn-success" : "btn-danger"}`}
                        onClick={() => void downloadWithSession(`/api/certificado?id=${row.id}&tipo=${certificateInfo(row.estado).kind}&descargar=1`, `${certificateInfo(row.estado).filenamePrefix}-${row.numeroIdentificacion}.pdf`).catch(error => setNotice(error.message))}
                      >{row.estado === "ACTIVO" ? "Certificado PDF" : "Carta PDF"}</button>
                      <button
                        type="button"
                        onClick={() => void eliminar(row)}
                        disabled={busyId === row.id}
                        className="btn btn-danger btn-sm"
                      >
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { Affiliate } from "@/db/schema";
import { certificateInfo } from "@/lib/certificate-kind";
import { adminFetch, downloadWithSession } from "@/lib/client-session";
import { ESTADOS, edadAfiliado, yearsAndMonths } from "@/lib/affiliates";
import { membershipDatesChanged, membershipStateFromDates } from "@/lib/membership-state";

type Props = {
  affiliate?: Affiliate;
  onSaved?: (affiliate: Affiliate) => void;
  onCancel?: () => void;
};

const fieldClass =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-jac-blue focus:ring-4 focus:ring-jac-blue/10";
const labelClass = "block text-[11px] font-bold uppercase tracking-wide text-slate-500";

export function AffiliateForm({ affiliate, onSaved, onCancel }: Props) {
  const router = useRouter();
  const editing = Boolean(affiliate);

  const [form, setForm] = useState({
    numeroIdentificacion: affiliate?.numeroIdentificacion ?? "",
    nombreAfiliado: affiliate?.nombreAfiliado ?? "",
    fechaAfiliacion: affiliate?.fechaAfiliacion ?? "",
    estado: affiliate?.estado ?? "ACTIVO",
    lugarExpedicion: affiliate?.lugarExpedicion ?? "",
    fechaNacimiento: affiliate?.fechaNacimiento ?? "",
    tiempoResidencia: affiliate?.tiempoResidencia ?? "",
    fechaRetiro: affiliate?.fechaRetiro ?? "",
    fechaReintegro: affiliate?.fechaReintegro ?? "",
    consecutivo: affiliate?.consecutivo?.toString() ?? "",
    numeroRegistro: affiliate?.numeroRegistro?.toString() ?? "",
    folio: affiliate?.folio ?? "",
    observacion: affiliate?.observacion ?? "",
    telefono: affiliate?.telefono ?? "",
    direccion: affiliate?.direccion ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState("");

  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const value = event.target.value;
    setForm(previous => {
      const next = { ...previous, [key]: value };
      if (key === "fechaRetiro" || key === "fechaReintegro") {
        next.estado = membershipStateFromDates(next, previous);
      } else if (key === "estado" && membershipDatesChanged(next, affiliate ?? {})) {
        next.estado = membershipStateFromDates(next, affiliate);
      }
      return next;
    });
  };
  const datesEdited = membershipDatesChanged(form, affiliate ?? {});

  const preview = useMemo(() => {
    return {
      edad: form.fechaNacimiento ? edadAfiliado(form.fechaNacimiento) : "—",
      residencia: form.tiempoResidencia
        ? form.tiempoResidencia
        : yearsAndMonths(form.fechaAfiliacion || undefined, form.estado === "ACTIVO" ? undefined : form.fechaRetiro || undefined),
    };
  }, [form.fechaNacimiento, form.fechaAfiliacion, form.fechaRetiro, form.tiempoResidencia, form.estado]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors([]);
    setSuccess("");
    try {
      const response = await adminFetch(editing ? `/api/affiliates/${affiliate?.id}` : "/api/affiliates", {
        method: editing ? "PUT" : "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await response.json()) as { ok: boolean; message?: string; errors?: string[]; data?: Affiliate };
      if (!json.ok) {
        setErrors(json.errors ?? [json.message ?? "No fue posible guardar."]);
        return;
      }
      if (onSaved && json.data) {
        onSaved(json.data);
        return;
      }
      const savedList = json.data?.estado === "ACTIVO" ? "Afiliados" : "Desafiliados";
      setSuccess(editing ? `Cambios guardados. El registro aparece en ${savedList} y el movimiento queda en el historial.` : "Afiliado agregado al libro virtual. Abriendo su ficha…");
      if (!editing && json.data?.id) {
        router.push(`/admin/afiliados/${json.data.id}`);
        return;
      }
      router.refresh();
      if (!editing) {
        setForm({
          numeroIdentificacion: "",
          nombreAfiliado: "",
          fechaAfiliacion: "",
          estado: "ACTIVO",
          lugarExpedicion: "",
          fechaNacimiento: "",
          tiempoResidencia: "",
          fechaRetiro: "",
          fechaReintegro: "",
          consecutivo: "",
          numeroRegistro: "",
          folio: "",
          observacion: "",
          telefono: "",
          direccion: "",
        });
      }
    } catch {
      setErrors(["Error de conexión. Intente nuevamente."]);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <fieldset className="rounded-2xl border border-slate-200 p-4">
        <legend className="px-2 text-sm font-black text-jac-blue">Datos de identificación</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="numeroIdentificacion">
              No. Identificación *
            </label>
            <input id="numeroIdentificacion" value={form.numeroIdentificacion} onChange={update("numeroIdentificacion")} className={fieldClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="lugarExpedicion">
              Lugar de expedición de documento
            </label>
            <input id="lugarExpedicion" value={form.lugarExpedicion} onChange={update("lugarExpedicion")} className={fieldClass} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="nombreAfiliado">
              Nombre del afiliado *
            </label>
            <input id="nombreAfiliado" value={form.nombreAfiliado} onChange={update("nombreAfiliado")} className={fieldClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="fechaNacimiento">
              Fecha de nacimiento
            </label>
            <input id="fechaNacimiento" type="date" value={form.fechaNacimiento} onChange={update("fechaNacimiento")} className={fieldClass} />
          </div>
          <div>
            <label className={labelClass}>Edad del afiliado (calculada)</label>
            <p className="mt-1 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700">{preview.edad}</p>
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border border-slate-200 p-4">
        <legend className="px-2 text-sm font-black text-jac-blue">Afiliación</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="estado">
              Estado
            </label>
            <select id="estado" value={form.estado} onChange={update("estado")} className={fieldClass}>
              {ESTADOS.map((estado) => (
                <option key={estado} value={estado}>
                  {estado}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="fechaAfiliacion">
              Fecha de afiliación
            </label>
            <input id="fechaAfiliacion" type="date" value={form.fechaAfiliacion} onChange={update("fechaAfiliacion")} className={fieldClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="tiempoResidencia">
              T. de residencia (vacío = automático)
            </label>
            <input id="tiempoResidencia" value={form.tiempoResidencia} onChange={update("tiempoResidencia")} className={fieldClass} placeholder="22 AÑOS 8 MESES" />
          </div>
          <div>
            <label className={labelClass}>T. de residencia (calculado)</label>
            <p className="mt-1 rounded-xl bg-slate-50 px-3 py-2.5 text-sm font-bold text-slate-700">{preview.residencia || "—"}</p>
          </div>
          <div>
            <label className={labelClass} htmlFor="fechaRetiro">
              Fecha de retiro
            </label>
            <input id="fechaRetiro" type="date" value={form.fechaRetiro} onChange={update("fechaRetiro")} className={fieldClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="fechaReintegro">
              Fecha de reintegro
            </label>
            <input id="fechaReintegro" type="date" value={form.fechaReintegro} onChange={update("fechaReintegro")} className={fieldClass} />
          </div>
          <div role="status" aria-live="polite" className={`rounded-2xl border p-4 sm:col-span-2 ${form.estado === "ACTIVO" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"}`}>
            <p className="text-sm font-black">Estado al guardar: {form.estado}</p>
            <p className="mt-1 text-sm">
              {datesEdited
                ? form.estado === "ACTIVO"
                  ? "Al guardar aparecerá en Afiliados. Se conservarán las fechas anteriores y su historial."
                  : "Al guardar dejará de aparecer en Afiliados y pasará a Desafiliados. No se borrará su información."
                : "Registre una fecha de retiro para desafiliar o una fecha de reintegro para activar. El estado se actualiza automáticamente."}
            </p>
            <p className="mt-1 text-xs opacity-80">Si hay ambas fechas, se toma el movimiento más reciente. No necesita cambiar el estado manualmente.</p>
          </div>
        </div>
      </fieldset>

      <fieldset className="rounded-2xl border border-slate-200 p-4">
        <legend className="px-2 text-sm font-black text-jac-blue">Control del libro</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={labelClass} htmlFor="consecutivo">
              No. consecutivo
            </label>
            <input id="consecutivo" inputMode="numeric" value={form.consecutivo} onChange={update("consecutivo")} className={fieldClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="numeroRegistro">
              No. registro
            </label>
            <input id="numeroRegistro" inputMode="numeric" value={form.numeroRegistro} onChange={update("numeroRegistro")} className={fieldClass} />
          </div>
          <div>
            <label className={labelClass} htmlFor="folio">
              No. folio
            </label>
            <input id="folio" value={form.folio} onChange={update("folio")} className={fieldClass} placeholder="2 V-3" />
          </div>
          <div>
            <label className={labelClass} htmlFor="telefono">
              Teléfono
            </label>
            <input id="telefono" value={form.telefono} onChange={update("telefono")} className={fieldClass} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass} htmlFor="direccion">
              Dirección
            </label>
            <input id="direccion" value={form.direccion} onChange={update("direccion")} className={fieldClass} />
          </div>
          <div className="sm:col-span-3">
            <label className={labelClass} htmlFor="observacion">
              Observación
            </label>
            <textarea id="observacion" rows={3} value={form.observacion} onChange={update("observacion")} className={fieldClass} />
          </div>
        </div>
      </fieldset>

      {errors.length > 0 ? (
        <ul className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errors.map((error) => (
            <li key={error}>• {error}</li>
          ))}
        </ul>
      ) : null}
      {success ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {success}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary"
        >
          {saving ? "Guardando…" : editing ? "Guardar cambios" : "Agregar al libro virtual"}
        </button>
        {editing && affiliate ? (
          <button type="button" onClick={() => void downloadWithSession(`/api/certificado?id=${affiliate.id}&tipo=${certificateInfo(affiliate.estado).kind}&descargar=1`, `${certificateInfo(affiliate.estado).filenamePrefix}-${affiliate.numeroIdentificacion}.pdf`).catch(error => setErrors([error.message]))} className="btn btn-outline">
            {certificateInfo(affiliate.estado).downloadLabel}
          </button>
        ) : null}
        {onCancel ? (
          <button type="button" onClick={onCancel} className="btn btn-ghost">Volver a las opciones</button>
        ) : (
          <Link href="/admin" className="btn btn-ghost">Volver al panel</Link>
        )}
      </div>
    </form>
  );
}

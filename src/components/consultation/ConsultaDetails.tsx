import type { ConsultaResult } from "@/app/api/consulta/route";

type Item = { label: string; value: string };

function group(result: ConsultaResult, active: boolean): { title: string; items: Item[] }[] {
  return [
    {
      title: "Datos de la persona",
      items: [
        { label: "No. identificación", value: result.documento },
        { label: "Nombre del afiliado", value: result.nombre },
        { label: "Lugar de expedición", value: result.lugarExpedicion },
        { label: "Fecha de nacimiento", value: result.fechaNacimiento },
        { label: "Edad", value: result.edad },
        { label: "Teléfono", value: result.telefono },
        { label: "Dirección", value: result.direccion },
      ],
    },
    {
      title: "Registro en el libro virtual",
      items: [
        { label: "Estado actual", value: result.estado },
        { label: "Fecha de afiliación", value: result.fechaAfiliacion },
        active
          ? { label: "Antigüedad de la afiliación", value: result.antiguedad }
          : { label: "Fecha de retiro", value: result.fechaRetiro },
        { label: "T. de residencia", value: result.residencia },
        { label: active ? "Último reintegro registrado" : "Último reintegro", value: result.fechaReintegro },
        { label: "No. consecutivo", value: result.consecutivo },
        { label: "No. registro", value: result.numeroRegistro },
        { label: "No. folio", value: result.folio },
        { label: "Observación", value: result.observacion },
      ],
    },
  ];
}

/** Todos los datos guardados para la cédula consultada. */
export function ConsultaDetails({ result }: { result: ConsultaResult }) {
  return (
    <div className="space-y-4">
      {group(result, result.activo).map(section => (
        <section key={section.title}>
          <h3 className="mb-2 text-[11px] font-black uppercase tracking-widest text-slate-500">{section.title}</h3>
          <dl className="grid grid-cols-2 gap-2 text-sm lg:grid-cols-3">
            {section.items.map(item => (
              <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{item.label}</dt>
                <dd className="break-words font-black text-slate-900">{item.value || "—"}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

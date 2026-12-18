import { db } from "@/db";
import { affiliateHistory, type Affiliate } from "@/db/schema";
import { formatDate } from "@/lib/affiliates";

export const FIELD_LABELS: Record<string, string> = {
  numeroIdentificacion: "No. identificación",
  nombreAfiliado: "Nombre",
  fechaAfiliacion: "Fecha de afiliación",
  estado: "Estado",
  lugarExpedicion: "Lugar de expedición",
  fechaNacimiento: "Fecha de nacimiento",
  tiempoResidencia: "T. de residencia",
  fechaRetiro: "Fecha de retiro",
  fechaReintegro: "Fecha de reintegro",
  consecutivo: "No. consecutivo",
  numeroRegistro: "No. registro",
  folio: "No. folio",
  observacion: "Observación",
  telefono: "Teléfono",
  direccion: "Dirección",
};

const DATE_FIELDS = new Set(["fechaAfiliacion", "fechaNacimiento", "fechaRetiro", "fechaReintegro"]);

function show(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (DATE_FIELDS.has(key)) return formatDate(String(value));
  return String(value);
}

/** Lista legible de los campos que cambiaron entre dos versiones. */
export function describeChanges(before: Affiliate, after: Record<string, unknown>): string[] {
  const changes: string[] = [];
  for (const key of Object.keys(FIELD_LABELS)) {
    if (key === "estado") continue;
    if (!(key in after)) continue;
    const prev = (before as Record<string, unknown>)[key] ?? null;
    const next = after[key] ?? null;
    const a = prev === "" ? null : prev;
    const b = next === "" ? null : next;
    if (String(a ?? "") !== String(b ?? "")) {
      changes.push(`${FIELD_LABELS[key]}: ${show(key, prev)} → ${show(key, next)}`);
    }
  }
  return changes;
}

export type HistoryEntry = {
  affiliateId: number;
  documento: string;
  nombre: string;
  accion: "REGISTRO" | "ACTUALIZACION" | "CAMBIO_ESTADO" | "IMPORTACION" | "ELIMINACION";
  detalle?: string;
  estadoAnterior?: string;
  estadoNuevo?: string;
  usuario?: string;
  createdAt?: Date;
};

export async function logHistory(entry: HistoryEntry): Promise<void> {
  try {
    await db.insert(affiliateHistory).values({
      affiliateId: entry.affiliateId,
      documento: entry.documento,
      nombre: entry.nombre,
      accion: entry.accion,
      detalle: entry.detalle ?? "",
      estadoAnterior: entry.estadoAnterior ?? "",
      estadoNuevo: entry.estadoNuevo ?? "",
      usuario: entry.usuario ?? "sistema",
      ...(entry.createdAt ? { createdAt: entry.createdAt } : {}),
    });
  } catch (error) {
    console.error("history log error", error);
  }
}

export const ACCION_LABELS: Record<string, string> = {
  REGISTRO: "Registro en el libro",
  ACTUALIZACION: "Actualización de datos",
  CAMBIO_ESTADO: "Cambio de estado",
  IMPORTACION: "Importación masiva",
  ELIMINACION: "Eliminación del libro",
};

export function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

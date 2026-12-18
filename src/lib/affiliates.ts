import type { Affiliate } from "@/db/schema";

export const ESTADOS = ["ACTIVO", "DESAFILIADO", "RETIRADO"] as const;
export type Estado = (typeof ESTADOS)[number];

export function normalizeEstado(value: string | null | undefined): Estado {
  const upper = (value ?? "").trim().toUpperCase();
  if (upper === "DESAFILIADO" || upper === "INACTIVO" || upper === "RETIRADO" || upper === "RETIRO") {
    return upper === "RETIRADO" || upper === "RETIRO" ? "RETIRADO" : "DESAFILIADO";
  }
  return "ACTIVO";
}

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** Recibe 'YYYY-MM-DD' y devuelve 'DD/MM/YYYY' (formato del libro Excel). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "";
  const [y, m, d] = value.split("-");
  if (!y || !m || !d) return value;
  return `${d}/${m}/${y}`;
}

/** 'DD/MM/YYYY' -> 'YYYY-MM-DD' (para importar CSV del Excel). */
export function parseFlexibleDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const match = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (match) {
    const [, d, m, y] = match;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function formatLongDate(value: string | null | undefined): string {
  if (!value) return "";
  const [y, m, d] = value.split("-").map((part) => Number(part));
  if (!y || !m || !d) return "";
  return `${d} de ${MONTHS[m - 1]} de ${y}`;
}

function diffMonths(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  if (!fy || !fm || !ty || !tm) return 0;
  let months = (ty - fy) * 12 + (tm - fm);
  if (td < fd) months -= 1;
  return Math.max(months, 0);
}

export function yearsAndMonths(from: string | null | undefined, to: string | null | undefined): string {
  if (!from) return "";
  const end = to ?? new Date().toISOString().slice(0, 10);
  const months = diffMonths(from, end);
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const yearsLabel = years > 0 ? `${years} ${years === 1 ? "AÑO" : "AÑOS"}` : "";
  const monthsLabel = rest > 0 ? `${rest} ${rest === 1 ? "MES" : "MESES"}` : "";
  return [yearsLabel, monthsLabel].filter(Boolean).join(" ") || "0 MESES";
}

/** EDAD DEL AFILIADO: ej. "60 AÑOS". */
export function edadAfiliado(fechaNacimiento: string | null | undefined): string {
  if (!fechaNacimiento) return "";
  const today = new Date().toISOString().slice(0, 10);
  const [by, bm, bd] = fechaNacimiento.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  if (!by || !ty) return "";
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  if (age < 0) return "";
  return `${age} AÑOS`;
}

/** T. DE RESIDENCIA (calculado desde la fecha de afiliación, o texto guardado). */
export function tiempoDeResidencia(affiliate: Pick<Affiliate, "fechaAfiliacion" | "tiempoResidencia" | "fechaRetiro" | "estado">): string {
  if (affiliate.tiempoResidencia?.trim()) return affiliate.tiempoResidencia.trim();
  return yearsAndMonths(affiliate.fechaAfiliacion, affiliate.estado === "ACTIVO" ? undefined : affiliate.fechaRetiro || undefined);
}


export function maskDocumento(documento: string): string {
  if (documento.length <= 4) return documento;
  const visible = documento.slice(-3);
  return `${"•".repeat(Math.max(documento.length - 3, 1))}${visible}`;
}

export function estadoClasses(estado: string): string {
  switch (normalizeEstado(estado)) {
    case "ACTIVO":
      return "bg-emerald-500/15 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300";
    case "DESAFILIADO":
      return "bg-rose-500/15 text-rose-700 ring-rose-500/30 dark:text-rose-300";
    default:
      return "bg-amber-500/15 text-amber-700 ring-amber-500/30 dark:text-amber-300";
  }
}

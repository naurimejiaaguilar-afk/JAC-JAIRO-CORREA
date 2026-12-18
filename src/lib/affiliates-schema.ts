import { normalizeEstado, parseFlexibleDate } from "@/lib/affiliates";
import { isValidIsoDate, localTodayIso, membershipDatesChanged, membershipStateFromDates, type MembershipSnapshot } from "@/lib/membership-state";

export type AffiliatePayload = {
  numeroIdentificacion: string;
  nombreAfiliado: string;
  fechaAfiliacion: string | null;
  estado: string;
  lugarExpedicion: string;
  fechaNacimiento: string | null;
  tiempoResidencia: string;
  fechaRetiro: string | null;
  fechaReintegro: string | null;
  consecutivo: number | null;
  numeroRegistro: number | null;
  folio: string;
  observacion: string;
  telefono: string;
  direccion: string;
};

function str(value: unknown): string {
  return value === null || value === undefined ? "" : String(value).trim();
}

function optionalInt(value: unknown): number | null {
  const raw = str(value).replace(/[^\d]/g, "");
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export type ParseResult = { ok: true; data: AffiliatePayload } | { ok: false; errors: string[] };

export function parseAffiliatePayload(body: unknown, previous?: MembershipSnapshot): ParseResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, errors: ["Los datos del afiliado no son válidos."] };
  const input = body as Record<string, unknown>;
  const errors: string[] = [];
  const readDate = (value: unknown, label: string): string | null => {
    const raw = str(value);
    if (!raw) return null;
    const date = parseFlexibleDate(raw);
    if (!date || !isValidIsoDate(date)) {
      errors.push(`La fecha de ${label} no es válida.`);
      return null;
    }
    return date;
  };

  const numeroIdentificacion = str(input.numeroIdentificacion).replace(/\s+/g, "");
  const nombreAfiliado = str(input.nombreAfiliado).toUpperCase();
  if (!numeroIdentificacion) errors.push("El número de identificación es obligatorio.");
  if (numeroIdentificacion.length > 40) errors.push("El número de identificación es demasiado largo.");
  if (!nombreAfiliado) errors.push("El nombre del afiliado es obligatorio.");
  if (nombreAfiliado.length > 160) errors.push("El nombre del afiliado es demasiado largo.");

  const fechaAfiliacion = readDate(input.fechaAfiliacion, "afiliación");
  const fechaNacimiento = readDate(input.fechaNacimiento, "nacimiento");
  let fechaRetiro = readDate(input.fechaRetiro, "retiro");
  let fechaReintegro = readDate(input.fechaReintegro, "reintegro");
  let estado = normalizeEstado(str(input.estado ?? previous?.estado));

  const snapshot = { estado, fechaRetiro, fechaReintegro };
  const manualStateChange = previous && estado !== normalizeEstado(previous.estado) && !membershipDatesChanged(snapshot, previous);
  if (manualStateChange) {
    // Los controles manuales de estado siguen disponibles y también registran la fecha del movimiento.
    const today = localTodayIso();
    if (estado === "ACTIVO") {
      fechaReintegro = today;
      if (fechaRetiro && today < fechaRetiro) errors.push("La fecha de reintegro no puede ser anterior al último retiro.");
    } else {
      fechaRetiro = today;
      if (fechaReintegro && today < fechaReintegro) errors.push("La fecha de retiro no puede ser anterior al último reintegro.");
    }
  } else {
    estado = membershipStateFromDates(snapshot, previous);
  }

  if (estado !== "ACTIVO" && !fechaRetiro) fechaRetiro = localTodayIso();
  if (estado === "ACTIVO" && previous && normalizeEstado(previous.estado) !== "ACTIVO" && !fechaReintegro) fechaReintegro = localTodayIso();
  if (errors.length) return { ok: false, errors };

  return {
    ok: true,
    data: {
      numeroIdentificacion,
      nombreAfiliado,
      fechaAfiliacion,
      estado,
      lugarExpedicion: str(input.lugarExpedicion).toUpperCase(),
      fechaNacimiento,
      tiempoResidencia: str(input.tiempoResidencia).toUpperCase(),
      fechaRetiro,
      fechaReintegro,
      consecutivo: optionalInt(input.consecutivo),
      numeroRegistro: optionalInt(input.numeroRegistro),
      folio: str(input.folio).toUpperCase(),
      observacion: str(input.observacion),
      telefono: str(input.telefono),
      direccion: str(input.direccion),
    },
  };
}

const CSV_FIELDS: Record<keyof AffiliatePayload, string[]> = {
  numeroIdentificacion: ["no. identificacion", "no identificacion", "n identificacion", "identificacion", "documento", "cedula"],
  nombreAfiliado: ["nombre del afiliado", "nombre", "nombre afiliado"],
  fechaAfiliacion: ["fecha de afiliacion", "fecha afiliacion"],
  estado: ["estado"],
  lugarExpedicion: ["lugar de expedicion de documento", "lugar de expedicion"],
  fechaNacimiento: ["fecha de nacimiento", "fecha nacimiento"],
  tiempoResidencia: ["t. de residencia", "tiempo de residencia"],
  fechaRetiro: ["fecha de retiro", "fecha retiro"],
  fechaReintegro: ["fecha de reintegro", "fecha reintegro"],
  consecutivo: ["no. consecutivo", "consecutivo"],
  numeroRegistro: ["no. registro", "registro"],
  folio: ["no. folio", "folio"],
  observacion: ["observacion"],
  telefono: ["telefono"],
  direccion: ["direccion"],
};

function normalizeHeader(header: string): string {
  return header.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[º°#]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Omite columnas inexistentes para no borrar las fechas históricas al actualizar desde CSV. */
export function mapCsvRow(headers: string[], row: string[]): Record<string, unknown> | null {
  const record: Record<string, string> = {};
  headers.forEach((header, index) => { record[normalizeHeader(header)] = (row[index] ?? "").trim(); });
  const mapped: Record<string, unknown> = {};
  for (const [field, aliases] of Object.entries(CSV_FIELDS)) {
    const present = aliases.find(alias => alias in record);
    if (present !== undefined) mapped[field] = aliases.map(alias => record[alias]).find(value => Boolean(value)) ?? "";
  }
  if (!mapped.numeroIdentificacion || !mapped.nombreAfiliado) return null;
  if (mapped.estado) mapped.estado = normalizeEstado(String(mapped.estado));
  else delete mapped.estado;
  return mapped;
}

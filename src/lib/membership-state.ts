import { normalizeEstado, type Estado } from "@/lib/affiliates";

export type MembershipSnapshot = {
  estado?: string | null;
  fechaRetiro?: string | null;
  fechaReintegro?: string | null;
};

/** Evita guardar fechas inexistentes como el 31 de febrero. */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1) return false;
  const date = new Date(`${value}T12:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function dateValue(value: string | null | undefined): string | null {
  const clean = value?.trim();
  return clean && isValidIsoDate(clean) ? clean : null;
}

export function membershipDatesChanged(next: MembershipSnapshot, previous: MembershipSnapshot): boolean {
  return dateValue(next.fechaRetiro) !== dateValue(previous.fechaRetiro)
    || dateValue(next.fechaReintegro) !== dateValue(previous.fechaReintegro);
}

/**
 * Regla compartida por formularios, API e importaciones:
 * - retiro más reciente: DESAFILIADO;
 * - reintegro más reciente: ACTIVO;
 * - mismo día: prevalece la fecha que acaba de modificarse;
 * - sin cambios de fechas: no deshacer el estado al editar otro dato.
 * Las fechas históricas se conservan; el registro nunca se elimina.
 */
export function membershipStateFromDates(next: MembershipSnapshot, previous?: MembershipSnapshot): Estado {
  const requested = normalizeEstado(next.estado);
  const retiro = dateValue(next.fechaRetiro);
  const reintegro = dateValue(next.fechaReintegro);
  if (previous && !membershipDatesChanged(next, previous)) return requested;

  if (retiro && reintegro) {
    if (retiro > reintegro) return "DESAFILIADO";
    if (reintegro > retiro) return "ACTIVO";
    if (previous) {
      const retiroChanged = retiro !== dateValue(previous.fechaRetiro);
      const reintegroChanged = reintegro !== dateValue(previous.fechaReintegro);
      if (retiroChanged && !reintegroChanged) return "DESAFILIADO";
      if (reintegroChanged && !retiroChanged) return "ACTIVO";
    }
    // Si se cargan ambas fechas iguales a la vez, el estado desempata.
    return requested;
  }
  if (retiro) return "DESAFILIADO";
  if (reintegro) return "ACTIVO";
  return requested;
}

export function localTodayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

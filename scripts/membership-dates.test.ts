import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidIsoDate, localTodayIso, membershipStateFromDates } from "../src/lib/membership-state";
import { mapCsvRow, parseAffiliatePayload } from "../src/lib/affiliates-schema";
import { tiempoDeResidencia, yearsAndMonths } from "../src/lib/affiliates";
import type { MembershipSnapshot } from "../src/lib/membership-state";

const base = { numeroIdentificacion: "999000111", nombreAfiliado: "Persona de prueba", estado: "ACTIVO" };
const retired = { ...base, estado: "DESAFILIADO", fechaRetiro: "2024-03-10", fechaReintegro: null };
const reinstated = { ...base, estado: "ACTIVO", fechaRetiro: "2024-03-10", fechaReintegro: "2024-06-12" };
function parse(input: Record<string, unknown>, before?: MembershipSnapshot) {
  const result = parseAffiliatePayload(input, before);
  if (!result.ok) throw new Error(result.errors.join(" "));
  return result.data;
}

test("una fecha de retiro cambia ACTIVO a DESAFILIADO", () => {
  assert.equal(parse({ ...base, fechaRetiro: "2024-03-10" }).estado, "DESAFILIADO");
});
test("un reintegro reactiva sin borrar la fecha de retiro", () => {
  const saved = parse({ ...retired, fechaReintegro: "2024-06-12" }, retired);
  assert.equal(saved.estado, "ACTIVO");
  assert.equal(saved.fechaRetiro, retired.fechaRetiro);
  assert.equal(saved.fechaReintegro, "2024-06-12");
});
test("retiro posterior al reintegro vuelve al libro de desafiliados", () => {
  const saved = parse({ ...reinstated, fechaRetiro: "2025-01-08" }, reinstated);
  assert.equal(saved.estado, "DESAFILIADO");
  assert.equal(saved.fechaReintegro, reinstated.fechaReintegro);
});
test("reintegro posterior a un segundo retiro vuelve a activar", () => {
  const before = { ...reinstated, estado: "DESAFILIADO", fechaRetiro: "2025-01-08" };
  assert.equal(parse({ ...before, fechaReintegro: "2025-02-09" }, before).estado, "ACTIVO");
});
test("un retiro histórico anterior al reintegro no deshace la afiliación actual", () => {
  assert.equal(parse({ ...reinstated, fechaRetiro: "2024-02-01" }, reinstated).estado, "ACTIVO");
});
test("un reintegro histórico anterior a un retiro reciente no activa por error", () => {
  const before = { ...retired, fechaRetiro: "2025-01-08" };
  assert.equal(parse({ ...before, fechaReintegro: "2024-06-12" }, before).estado, "DESAFILIADO");
});
test("reintegro el mismo día del retiro queda ACTIVO", () => {
  assert.equal(parse({ ...retired, fechaReintegro: retired.fechaRetiro }, retired).estado, "ACTIVO");
});
test("retiro el mismo día del último reintegro queda DESAFILIADO", () => {
  assert.equal(parse({ ...reinstated, fechaRetiro: reinstated.fechaReintegro }, reinstated).estado, "DESAFILIADO");
});
test("editar contacto después de un retiro del mismo día no reintegra", () => {
  const before = { ...base, estado: "DESAFILIADO", fechaRetiro: "2024-06-12", fechaReintegro: "2024-06-12" };
  assert.equal(parse({ ...before, telefono: "3001234567" }, before).estado, "DESAFILIADO");
});
test("editar contacto después de un reintegro no vuelve a desafiliar", () => {
  assert.equal(parse({ ...reinstated, direccion: "Nueva dirección" }, reinstated).estado, "ACTIVO");
});
test("editar un registro RETIRADO sin tocar fechas conserva esa clasificación manual", () => {
  const before = { ...retired, estado: "RETIRADO" };
  assert.equal(parse({ ...before, telefono: "3001234567" }, before).estado, "RETIRADO");
});
test("registrar una nueva fecha de retiro asigna DESAFILIADO incluso si había otra clasificación", () => {
  const before = { ...retired, estado: "RETIRADO" };
  assert.equal(parse({ ...before, fechaRetiro: "2025-01-08" }, before).estado, "DESAFILIADO");
});
test("activar manualmente registra un nuevo reintegro y conserva el retiro", () => {
  const saved = parse({ ...retired, estado: "ACTIVO" }, retired);
  assert.equal(saved.estado, "ACTIVO");
  assert.equal(saved.fechaRetiro, retired.fechaRetiro);
  assert.equal(saved.fechaReintegro, localTodayIso());
});
test("desafiliar manualmente registra la fecha de retiro", () => {
  const saved = parse({ ...reinstated, estado: "DESAFILIADO" }, reinstated);
  assert.equal(saved.estado, "DESAFILIADO");
  assert.equal(saved.fechaRetiro, localTodayIso());
});
test("la sincronización reconoce un ACTIVO antiguo con retiro y sin reintegro", () => {
  assert.equal(membershipStateFromDates({ estado: "ACTIVO", fechaRetiro: "2026-01-03" }), "DESAFILIADO");
});
test("la sincronización conserva el estado si ambos movimientos tienen la misma fecha", () => {
  assert.equal(membershipStateFromDates({ estado: "DESAFILIADO", fechaRetiro: "2024-06-12", fechaReintegro: "2024-06-12" }), "DESAFILIADO");
});
test("las fechas inexistentes y el año cero se rechazan", () => {
  for (const value of ["2026-02-31", "2025-02-29", "2024-13-01", "0000-01-01"]) {
    assert.equal(isValidIsoDate(value), false);
    assert.equal(parseAffiliatePayload({ ...base, fechaRetiro: value }).ok, false);
  }
  assert.equal(isValidIsoDate("2024-02-29"), true);
});
test("CSV con acentos aplica el retiro automáticamente", () => {
  const row = mapCsvRow(["No. IDENTIFICACIÓN", "NOMBRE DEL AFILIADO", "ESTADO", "FECHA DE RETIRO"], [base.numeroIdentificacion, base.nombreAfiliado, "ACTIVO", "10/03/2024"]);
  assert(row);
  assert.equal(parse(row).estado, "DESAFILIADO");
});
test("CSV de reintegro omite columnas ausentes y conserva el retiro anterior", () => {
  const row = mapCsvRow(["DOCUMENTO", "NOMBRE", "FECHA DE REINTEGRO"], [base.numeroIdentificacion, base.nombreAfiliado, "12/06/2024"]);
  assert(row);
  assert.equal("fechaRetiro" in row, false);
  const saved = parse({ ...retired, ...row }, retired);
  assert.equal(saved.fechaRetiro, retired.fechaRetiro);
  assert.equal(saved.estado, "ACTIVO");
});
test("la residencia activa no queda congelada en un retiro histórico", () => {
  const row = { fechaAfiliacion: "2000-01-01", fechaRetiro: "2024-03-10", tiempoResidencia: "", estado: "ACTIVO" };
  assert.equal(tiempoDeResidencia(row), yearsAndMonths(row.fechaAfiliacion, undefined));
  assert.equal(tiempoDeResidencia({ ...row, estado: "DESAFILIADO" }), yearsAndMonths(row.fechaAfiliacion, row.fechaRetiro));
});

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliates } from "@/db/schema";
import { apiGuard } from "@/lib/auth";
import { ESTADOS, normalizeEstado } from "@/lib/affiliates";
import { logHistory, todayIso } from "@/lib/history";
import { isValidIsoDate } from "@/lib/membership-state";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

/** El control manual también registra el movimiento y respeta el orden de sus fechas. */
export async function POST(request: Request, { params }: Context) {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });
  const affiliateId = Number((await params).id);
  if (!Number.isSafeInteger(affiliateId) || affiliateId <= 0) return Response.json({ ok: false, message: "Identificador inválido" }, { status: 400 });

  const body = await request.json().catch(() => null) as { estado?: unknown; motivo?: unknown; fecha?: unknown } | null;
  const raw = typeof body?.estado === "string" ? body.estado.trim().toUpperCase() : "";
  if (!ESTADOS.includes(raw as (typeof ESTADOS)[number])) return Response.json({ ok: false, message: "Estado inválido." }, { status: 400 });
  const estado = normalizeEstado(raw);
  const motivo = typeof body?.motivo === "string" ? body.motivo.trim().slice(0, 500) : "";
  const fecha = typeof body?.fecha === "string" && body.fecha.trim() ? body.fecha.trim() : todayIso();
  if (!isValidIsoDate(fecha)) return Response.json({ ok: false, message: "La fecha del movimiento no es válida." }, { status: 400 });

  const [before] = await db.select().from(affiliates).where(eq(affiliates.id, affiliateId)).limit(1);
  if (!before) return Response.json({ ok: false, message: "Afiliado no encontrado" }, { status: 404 });
  if (estado === "ACTIVO" && before.fechaRetiro && fecha < before.fechaRetiro) {
    return Response.json({ ok: false, message: "El reintegro no puede ser anterior al último retiro." }, { status: 400 });
  }
  if (estado !== "ACTIVO" && before.fechaReintegro && fecha < before.fechaReintegro) {
    return Response.json({ ok: false, message: "El retiro no puede ser anterior al último reintegro." }, { status: 400 });
  }
  const previousDate = estado === "ACTIVO" ? before.fechaReintegro : before.fechaRetiro;
  if (before.estado === estado && previousDate === fecha) return Response.json({ ok: true, data: before, message: "El movimiento ya estaba registrado." });

  const changes = estado === "ACTIVO"
    ? { estado, fechaReintegro: fecha, updatedAt: new Date() }
    : { estado, fechaRetiro: fecha, updatedAt: new Date() };
  const [updated] = await db.update(affiliates).set(changes).where(eq(affiliates.id, affiliateId)).returning();
  await logHistory({
    affiliateId,
    documento: updated.numeroIdentificacion,
    nombre: updated.nombreAfiliado,
    accion: before.estado === estado ? "ACTUALIZACION" : "CAMBIO_ESTADO",
    estadoAnterior: before.estado,
    estadoNuevo: estado,
    detalle: [estado === "ACTIVO" ? `Reintegro con fecha ${fecha}` : `Retiro con fecha ${fecha}`, motivo ? `Motivo: ${motivo}` : ""].filter(Boolean).join(" · "),
    usuario: session.usuario,
  });
  return Response.json({ ok: true, data: updated });
}

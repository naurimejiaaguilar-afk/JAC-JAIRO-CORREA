import { eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliates } from "@/db/schema";
import { apiGuard } from "@/lib/auth";
import { parseAffiliatePayload } from "@/lib/affiliates-schema";
import { describeChanges, logHistory } from "@/lib/history";
import { membershipDatesChanged } from "@/lib/membership-state";

export const dynamic = "force-dynamic";

const UNIQUE_CODE = "23505";

type Context = { params: Promise<{ id: string }> };

async function findById(id: number) {
  const [row] = await db.select().from(affiliates).where(eq(affiliates.id, id)).limit(1);
  return row;
}

export async function GET(_request: Request, { params }: Context) {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });
  const { id } = await params;
  const row = await findById(Number.parseInt(id, 10));
  if (!row) return Response.json({ ok: false, message: "Afiliado no encontrado" }, { status: 404 });
  return Response.json({ ok: true, data: row });
}

export async function PUT(request: Request, { params }: Context) {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const affiliateId = Number.parseInt(id, 10);
  if (!Number.isFinite(affiliateId)) {
    return Response.json({ ok: false, message: "Identificador inválido" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, message: "JSON inválido" }, { status: 400 });
  }

  const before = await findById(affiliateId);
  if (!before) return Response.json({ ok: false, message: "Afiliado no encontrado" }, { status: 404 });

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ ok: false, message: "Datos de afiliado inválidos." }, { status: 400 });
  }
  const parsed = parseAffiliatePayload({ ...before, ...body }, before);
  if (!parsed.ok) {
    return Response.json({ ok: false, message: parsed.errors.join(" "), errors: parsed.errors }, { status: 400 });
  }

  const data = { ...parsed.data };

  try {
    const [updated] = await db
      .update(affiliates)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(affiliates.id, affiliateId))
      .returning();

    const changes = describeChanges(before, data as unknown as Record<string, unknown>);
    if (before.estado !== updated.estado) {
      await logHistory({
        affiliateId,
        documento: updated.numeroIdentificacion,
        nombre: updated.nombreAfiliado,
        accion: "CAMBIO_ESTADO",
        estadoAnterior: before.estado,
        estadoNuevo: updated.estado,
        detalle: [
          membershipDatesChanged(data, before) ? "Estado actualizado automáticamente según las fechas de retiro y reintegro." : "Cambio de estado desde la edición del registro.",
          ...changes,
        ].join(" · "),
        usuario: session.usuario,
      });
    } else if (changes.length > 0) {
      await logHistory({
        affiliateId,
        documento: updated.numeroIdentificacion,
        nombre: updated.nombreAfiliado,
        accion: "ACTUALIZACION",
        estadoAnterior: before.estado,
        estadoNuevo: updated.estado,
        detalle: changes.join(" · "),
        usuario: session.usuario,
      });
    }

    return Response.json({ ok: true, data: updated });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === UNIQUE_CODE) {
      return Response.json(
        { ok: false, message: "Ya existe un afiliado con ese número de identificación." },
        { status: 409 },
      );
    }
    console.error("update affiliate", error);
    return Response.json({ ok: false, message: "No fue posible actualizar el afiliado." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const affiliateId = Number.parseInt(id, 10);
  if (!Number.isFinite(affiliateId)) {
    return Response.json({ ok: false, message: "Identificador inválido" }, { status: 400 });
  }

  const [deleted] = await db.delete(affiliates).where(eq(affiliates.id, affiliateId)).returning();
  if (!deleted) return Response.json({ ok: false, message: "Afiliado no encontrado" }, { status: 404 });

  await logHistory({
    affiliateId,
    documento: deleted.numeroIdentificacion,
    nombre: deleted.nombreAfiliado,
    accion: "ELIMINACION",
    estadoAnterior: deleted.estado,
    detalle: "Registro eliminado del libro virtual por un administrador.",
    usuario: session.usuario,
  });

  return Response.json({ ok: true });
}

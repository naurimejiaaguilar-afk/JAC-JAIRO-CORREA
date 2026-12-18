import { eq } from "drizzle-orm";
import { db } from "@/db";
import { solicitudes } from "@/db/schema";
import { apiGuard } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const ESTADOS_SOLICITUD = ["PENDIENTE", "ATENDIDA", "RECHAZADA"];

export async function PATCH(request: Request, { params }: Context) {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });

  const { id } = await params;
  const solicitudId = Number.parseInt(id, 10);
  if (!Number.isFinite(solicitudId)) {
    return Response.json({ ok: false, message: "Identificador inválido" }, { status: 400 });
  }

  const body = (await request.json().catch(() => ({}))) as { estado?: string; respuesta?: string };
  const estado = (body.estado ?? "").toUpperCase();
  if (!ESTADOS_SOLICITUD.includes(estado)) {
    return Response.json({ ok: false, message: "Estado inválido" }, { status: 400 });
  }

  const [updated] = await db
    .update(solicitudes)
    .set({
      estado,
      respuesta: (body.respuesta ?? "").trim().slice(0, 1000) || `Gestionada por ${session.usuario}`,
      updatedAt: new Date(),
    })
    .where(eq(solicitudes.id, solicitudId))
    .returning();

  if (!updated) return Response.json({ ok: false, message: "Solicitud no encontrada" }, { status: 404 });
  return Response.json({ ok: true, data: updated });
}

import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { affiliates, solicitudes } from "@/db/schema";
import { apiGuard } from "@/lib/auth";
import { TIPOS_SOLICITUD } from "@/lib/solicitudes";

export const dynamic = "force-dynamic";

/** Listado para administradores. */
export async function GET() {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });
  const rows = await db.select().from(solicitudes).orderBy(desc(solicitudes.createdAt)).limit(500);
  return Response.json({ ok: true, data: rows });
}

/** Envío público desde el portal de afiliados (solo cédulas registradas). */
export async function POST(request: Request) {
  let body: { documento?: string; telefono?: string; tipo?: string; mensaje?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ ok: false, message: "Solicitud inválida" }, { status: 400 });
  }

  const documento = (body.documento ?? "").replace(/[^\dA-Za-z-]/g, "").trim();
  const telefono = (body.telefono ?? "").replace(/[^\d+ ]/g, "").trim().slice(0, 40);
  const tipo = (body.tipo ?? "").toUpperCase();
  const mensaje = (body.mensaje ?? "").trim().slice(0, 1000);

  if (!documento) return Response.json({ ok: false, message: "Escriba su número de cédula." }, { status: 400 });
  if (!TIPOS_SOLICITUD.includes(tipo as (typeof TIPOS_SOLICITUD)[number])) {
    return Response.json({ ok: false, message: "Seleccione el tipo de solicitud." }, { status: 400 });
  }
  if (mensaje.length < 10) {
    return Response.json({ ok: false, message: "Describa su solicitud (mínimo 10 caracteres)." }, { status: 400 });
  }

  const [affiliate] = await db
    .select()
    .from(affiliates)
    .where(eq(affiliates.numeroIdentificacion, documento))
    .limit(1);
  if (!affiliate) {
    return Response.json(
      { ok: false, message: "Esta opción es exclusiva para personas registradas en el libro de afiliados." },
      { status: 404 },
    );
  }

  // Anti-spam sencillo: máximo 3 solicitudes por cédula en 24 horas.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recientes = await db
    .select({ id: solicitudes.id })
    .from(solicitudes)
    .where(and(eq(solicitudes.documento, documento), gte(solicitudes.createdAt, since)));
  if (recientes.length >= 3) {
    return Response.json(
      { ok: false, message: "Ya enviaste varias solicitudes hoy. La Junta Directiva te contactará pronto." },
      { status: 429 },
    );
  }

  const [created] = await db
    .insert(solicitudes)
    .values({
      affiliateId: affiliate.id,
      documento,
      nombre: affiliate.nombreAfiliado,
      telefono,
      tipo,
      mensaje,
    })
    .returning({ id: solicitudes.id });

  return Response.json({
    ok: true,
    message: `Solicitud No. ${created.id} recibida. La Junta Directiva la revisará y se comunicará contigo.`,
  });
}

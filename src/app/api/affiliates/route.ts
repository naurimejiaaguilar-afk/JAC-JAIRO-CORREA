import { and, desc, ilike, or, eq, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { affiliates } from "@/db/schema";
import { apiGuard } from "@/lib/auth";
import { ensureSeed } from "@/db/seed";
import { parseAffiliatePayload } from "@/lib/affiliates-schema";
import { logHistory } from "@/lib/history";

export const dynamic = "force-dynamic";

const UNIQUE_CODE = "23505";

export async function GET(request: Request) {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });

  await ensureSeed();
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const estado = url.searchParams.get("estado")?.trim() ?? "";

  const filters: SQL[] = [];
  if (q) {
    const like = `%${q}%`;
    const condition = or(
      ilike(affiliates.nombreAfiliado, like),
      ilike(affiliates.numeroIdentificacion, like),
    );
    if (condition) filters.push(condition);
  }
  if (estado && estado !== "TODOS") {
    filters.push(eq(affiliates.estado, estado));
  }

  const rows = await db
    .select()
    .from(affiliates)
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(desc(affiliates.consecutivo), desc(affiliates.id))
    .limit(1000);

  return Response.json({ ok: true, data: rows });
}

export async function POST(request: Request) {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, message: "JSON inválido" }, { status: 400 });
  }

  const parsed = parseAffiliatePayload(body);
  if (!parsed.ok) {
    return Response.json({ ok: false, message: parsed.errors.join(" "), errors: parsed.errors }, { status: 400 });
  }

  try {
    const [created] = await db.insert(affiliates).values(parsed.data).returning();
    await logHistory({
      affiliateId: created.id,
      documento: created.numeroIdentificacion,
      nombre: created.nombreAfiliado,
      accion: "REGISTRO",
      estadoNuevo: created.estado,
      detalle: `Registro creado desde el panel administrativo (folio ${created.folio || "—"}).`,
      usuario: session.usuario,
    });
    return Response.json({ ok: true, data: created }, { status: 201 });
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === UNIQUE_CODE) {
      return Response.json(
        { ok: false, message: "Ya existe un afiliado con ese número de identificación." },
        { status: 409 },
      );
    }
    console.error("create affiliate", error);
    return Response.json({ ok: false, message: "No fue posible guardar el afiliado." }, { status: 500 });
  }
}

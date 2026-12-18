import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliateHistory, affiliates, certificateLogs } from "@/db/schema";
import { apiGuard } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await apiGuard())) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return Response.json({ ok: false, message: "Identificador inválido" }, { status: 400 });
  const [affiliate] = await db.select({ id: affiliates.id }).from(affiliates).where(eq(affiliates.id, id)).limit(1);
  if (!affiliate) return Response.json({ ok: false, message: "Afiliado no encontrado" }, { status: 404 });
  const [history, logs] = await Promise.all([
    db.select().from(affiliateHistory).where(eq(affiliateHistory.affiliateId, id)).orderBy(desc(affiliateHistory.createdAt), desc(affiliateHistory.id)),
    db.select().from(certificateLogs).where(eq(certificateLogs.affiliateId, id)).orderBy(desc(certificateLogs.createdAt)).limit(50),
  ]);
  return Response.json({ ok: true, history, logs }, { headers: { "Cache-Control": "private, no-store", Vary: "Cookie, Authorization, X-JAC-Session" } });
}

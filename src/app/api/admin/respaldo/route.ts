import { db } from "@/db";
import { affiliateHistory, affiliates, admins, certificateLogs, solicitudes } from "@/db/schema";
import { apiGuard } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Respaldo completo de la base de datos en formato JSON.
 * Solo accesible para administradores autenticados.
 */
export async function GET() {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });

  const [adminRows, affiliateRows, historyRows, logRows, solicitudRows] = await Promise.all([
    db.select({ id: admins.id, usuario: admins.usuario, nombre: admins.nombre, createdAt: admins.createdAt }).from(admins),
    db.select().from(affiliates),
    db.select().from(affiliateHistory),
    db.select().from(certificateLogs),
    db.select().from(solicitudes),
  ]);

  const backup = {
    formato: "respaldo-libro-virtual-jac",
    junta: "JAC BARRIO JAIRO CORREA",
    generadoPor: session.usuario,
    generadoEn: new Date().toISOString(),
    version: 1,
    totales: {
      administradores: adminRows.length,
      afiliados: affiliateRows.length,
      historial: historyRows.length,
      certificadosEmitidos: logRows.length,
      solicitudes: solicitudRows.length,
    },
    administradores: adminRows, // sin contraseñas jamás
    afiliados: affiliateRows,
    historial: historyRows,
    certificadosEmitidos: logRows,
    solicitudes: solicitudRows,
  };

  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return new Response(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="respaldo-libro-afiliados-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}

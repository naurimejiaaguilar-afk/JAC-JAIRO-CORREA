import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliates, certificateLogs } from "@/db/schema";
import { formatDate, maskDocumento, normalizeEstado } from "@/lib/affiliates";
import { certificateInfo } from "@/lib/certificate-kind";

export const dynamic = "force-dynamic";

/** Verifica la autenticidad de un certificado a partir de su código. */
export async function POST(request: Request) {
  let codigo = "";
  try {
    const body = (await request.json()) as { codigo?: string };
    codigo = (body.codigo ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "").trim();
  } catch {
    return Response.json({ ok: false, message: "Solicitud inválida" }, { status: 400 });
  }

  if (!/^JAC-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(codigo)) {
    return Response.json({ ok: false, message: "El código debe tener el formato JAC-XXXX-XXXX-XXXX." }, { status: 400 });
  }

  const [log] = await db
    .select()
    .from(certificateLogs)
    .where(eq(certificateLogs.codigoVerificacion, codigo))
    .orderBy(desc(certificateLogs.createdAt))
    .limit(1);

  if (!log) {
    return Response.json({ ok: true, data: { valido: false } });
  }

  const [affiliate] = await db.select().from(affiliates).where(eq(affiliates.id, log.affiliateId)).limit(1);

  return Response.json({
    ok: true,
    data: {
      valido: true,
      // Solo datos de validación del documento. La consulta por cédula es la vía para ver datos personales.
      nombre: log.nombre,
      documento: maskDocumento(log.documento),
      estadoEmision: log.estado || "—",
      tituloDocumento: log.estado ? certificateInfo(log.estado).title : "Documento registrado",
      tipoDocumento: log.estado ? certificateInfo(log.estado).kind : null,
      estadoActual: affiliate ? normalizeEstado(affiliate.estado) : "ELIMINADO",
      ultimaEmision: formatDate(log.createdAt.toISOString().slice(0, 10)),
    },
  });
}

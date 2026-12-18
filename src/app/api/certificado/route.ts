import { eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliates, certificateLogs } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { verificationCode } from "@/lib/verification";
import { getSession } from "@/lib/auth";
import { certificateInfo, isCertificateKind } from "@/lib/certificate-kind";
import { buildCertificatePdf } from "@/lib/pdf/certificate";
import { buildLetterPdf } from "@/lib/pdf/letter";

export const dynamic = "force-dynamic";

/** Cédula: consulta pública individual. ID interno: exclusivamente administradores. */
export async function GET(request: Request) {
  await ensureSeed();
  const url = new URL(request.url);
  const documento = (url.searchParams.get("documento") ?? "").replace(/[^\dA-Za-z-]/g, "").trim();
  const idParam = (url.searchParams.get("id") ?? "").trim();
  const requestedKind = url.searchParams.get("tipo");
  // "constancia" = membrete institucional (modelo de la junta). "certificado" = formato tipo credencial.
  const formato = url.searchParams.get("formato") === "certificado" ? "certificado" : "constancia";
  const download = url.searchParams.get("descargar") === "1";
  if (requestedKind && !isCertificateKind(requestedKind)) {
    return Response.json({ ok: false, message: "Tipo de documento inválido." }, { status: 400 });
  }
  if (!documento && !idParam) return Response.json({ ok: false, message: "Indique el número de cédula." }, { status: 400 });

  let origen: "AFILIADO" | "ADMIN" = "AFILIADO";
  let affiliate: typeof affiliates.$inferSelect | undefined;
  if (idParam) {
    if (!(await getSession())) return Response.json({ ok: false, message: "Acceso restringido a administradores." }, { status: 401 });
    origen = "ADMIN";
    const id = Number(idParam);
    if (!Number.isSafeInteger(id) || id <= 0) return Response.json({ ok: false, message: "Identificador inválido" }, { status: 400 });
    [affiliate] = await db.select().from(affiliates).where(eq(affiliates.id, id)).limit(1);
  } else {
    [affiliate] = await db.select().from(affiliates).where(eq(affiliates.numeroIdentificacion, documento)).limit(1);
  }
  if (!affiliate) return Response.json({ ok: false, message: "No encontramos un registro con esa cédula." }, { status: 404 });

  const info = certificateInfo(affiliate.estado);
  // Reconsultar siempre el estado: no emitir una carta de desafiliación a una persona ya reintegrada.
  if (requestedKind && requestedKind !== info.kind) {
    return Response.json({
      ok: false,
      estado: affiliate.estado,
      tipoDisponible: info.kind,
      message: info.kind === "afiliacion"
        ? "La persona tiene afiliación activa. Puede descargar su certificado de afiliación, no una carta de desafiliación."
        : "La persona no tiene afiliación activa. Puede descargar su carta de desafiliación, no un certificado de afiliación vigente.",
    }, { status: 409, headers: { "Cache-Control": "no-store" } });
  }

  const bytes = formato === "certificado" ? await buildCertificatePdf(affiliate) : await buildLetterPdf(affiliate);
  const body = new Uint8Array(bytes.slice()).buffer as ArrayBuffer;
  try {
    await db.insert(certificateLogs).values({
      affiliateId: affiliate.id,
      documento: affiliate.numeroIdentificacion,
      nombre: affiliate.nombreAfiliado,
      codigoVerificacion: verificationCode(affiliate),
      origen,
      estado: affiliate.estado,
      ip: (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 60),
      userAgent: (request.headers.get("user-agent") ?? "").slice(0, 200),
    });
  } catch (error) { console.error("certificate log", error); }

  return new Response(body, { status: 200, headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${info.filenamePrefix}-${affiliate.numeroIdentificacion}.pdf"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  } });
}

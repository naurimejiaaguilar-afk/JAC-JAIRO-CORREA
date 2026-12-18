import { eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliates } from "@/db/schema";
import { ensureSeed } from "@/db/seed";
import { edadAfiliado, formatDate, normalizeEstado, tiempoDeResidencia, yearsAndMonths } from "@/lib/affiliates";
import { verificationCode } from "@/lib/verification";
import { JUNTA } from "@/lib/junta";

export const dynamic = "force-dynamic";

export type ConsultaResult = {
  encontrado: boolean;
  activo: boolean;
  estado: string;
  nombre: string;
  documento: string;
  fechaAfiliacion: string;
  fechaRetiro: string;
  fechaReintegro: string;
  antiguedad: string;
  residencia: string;
  lugarExpedicion: string;
  fechaNacimiento: string;
  edad: string;
  telefono: string;
  direccion: string;
  observacion: string;
  consecutivo: string;
  numeroRegistro: string;
  folio: string;
  codigo: string;
  mensaje: string;
};

const empty = (documento: string, mensaje: string): ConsultaResult => ({
  encontrado: false,
  activo: false,
  estado: "",
  nombre: "",
  documento,
  fechaAfiliacion: "",
  fechaRetiro: "",
  fechaReintegro: "",
  antiguedad: "",
  residencia: "",
  lugarExpedicion: "",
  fechaNacimiento: "",
  edad: "",
  telefono: "",
  direccion: "",
  observacion: "",
  consecutivo: "",
  numeroRegistro: "",
  folio: "",
  codigo: "",
  mensaje,
});

export async function POST(request: Request) {
  await ensureSeed();

  let documento = "";
  try {
    const body = (await request.json()) as { documento?: string };
    documento = (body.documento ?? "").replace(/[^\dA-Za-z-]/g, "").trim();
  } catch {
    return Response.json({ ok: false, message: "Solicitud inválida" }, { status: 400 });
  }

  if (!documento) {
    return Response.json({ ok: false, message: "Escriba su número de cédula." }, { status: 400 });
  }
  if (documento.length < 5 || documento.length > 15) {
    return Response.json({ ok: false, message: "El número de cédula no parece válido." }, { status: 400 });
  }

  const [affiliate] = await db
    .select()
    .from(affiliates)
    .where(eq(affiliates.numeroIdentificacion, documento))
    .limit(1);

  if (!affiliate) {
    return Response.json({
      ok: true,
      data: empty(
        documento,
        `No encontramos un registro con esa cédula en el libro virtual de la ${JUNTA.nombreCorto}. Verifique el número o acérquese a la Junta Directiva para afiliarse.`,
      ),
    });
  }

  const estado = normalizeEstado(affiliate.estado);
  const activo = estado === "ACTIVO";
  const result: ConsultaResult = {
    encontrado: true,
    activo,
    estado,
    nombre: affiliate.nombreAfiliado,
    documento: affiliate.numeroIdentificacion,
    fechaAfiliacion: formatDate(affiliate.fechaAfiliacion),
    fechaRetiro: formatDate(affiliate.fechaRetiro),
    fechaReintegro: formatDate(affiliate.fechaReintegro),
    antiguedad: activo ? yearsAndMonths(affiliate.fechaAfiliacion, undefined) : "",
    residencia: tiempoDeResidencia(affiliate),
    lugarExpedicion: affiliate.lugarExpedicion,
    fechaNacimiento: formatDate(affiliate.fechaNacimiento),
    edad: edadAfiliado(affiliate.fechaNacimiento),
    telefono: affiliate.telefono,
    direccion: affiliate.direccion,
    observacion: affiliate.observacion,
    numeroRegistro: affiliate.numeroRegistro ? String(affiliate.numeroRegistro) : "",
    consecutivo: affiliate.consecutivo ? String(affiliate.consecutivo) : "",
    folio: affiliate.folio,
    codigo: verificationCode(affiliate),
    mensaje: activo
      ? `Su afiliación a la ${JUNTA.nombreCorto} está vigente. Ya puede descargar su certificado.`
      : `Su registro se encuentra en estado ${estado}${affiliate.fechaRetiro ? `, con fecha de retiro ${formatDate(affiliate.fechaRetiro)}` : ""}. Puede descargar su carta de desafiliación o solicitar su reintegro.`, 
  };

  return Response.json({ ok: true, data: result });
}

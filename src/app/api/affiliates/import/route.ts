import { eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliates, type NewAffiliate } from "@/db/schema";
import { apiGuard } from "@/lib/auth";
import { mapCsvRow, parseAffiliatePayload } from "@/lib/affiliates-schema";
import { logHistory } from "@/lib/history";

export const dynamic = "force-dynamic";

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === "," || char === ";") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((cell) => cell.trim() !== ""));
}

export async function POST(request: Request) {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });

  let csv = "";
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (file instanceof File) {
        csv = await file.text();
      } else {
        csv = String(form.get("csv") ?? "");
      }
    } else {
      const body = (await request.json()) as { csv?: string };
      csv = body.csv ?? "";
    }
  } catch {
    return Response.json({ ok: false, message: "No fue posible leer el archivo." }, { status: 400 });
  }

  if (!csv.trim()) {
    return Response.json({ ok: false, message: "El archivo está vacío." }, { status: 400 });
  }

  const rows = parseCsv(csv);
  if (rows.length < 2) {
    return Response.json({ ok: false, message: "El archivo debe tener encabezados y al menos una fila." }, { status: 400 });
  }

  const headers = rows[0];
  let inserted = 0;
  let updated = 0;
  let processed = 0;
  const errors: string[] = [];

  for (const rawRow of rows.slice(1)) {
    const mapped = mapCsvRow(headers, rawRow);
    if (!mapped) {
      errors.push("Fila sin identificación o nombre (se omitió).");
      continue;
    }
    try {
      const [before] = await db.select().from(affiliates)
        .where(eq(affiliates.numeroIdentificacion, String(mapped.numeroIdentificacion))).limit(1);
      const parsed = parseAffiliatePayload({ ...before, ...mapped }, before);
      if (!parsed.ok) {
        errors.push(`${mapped.numeroIdentificacion}: ${parsed.errors.join(" ")}`);
        continue;
      }
      const [saved] = await db.insert(affiliates).values(parsed.data as NewAffiliate)
        .onConflictDoUpdate({ target: affiliates.numeroIdentificacion, set: { ...parsed.data, updatedAt: new Date() } })
        .returning();
      if (before) updated += 1;
      else inserted += 1;
      processed += 1;
      await logHistory({
        affiliateId: saved.id,
        documento: saved.numeroIdentificacion,
        nombre: saved.nombreAfiliado,
        accion: "IMPORTACION",
        estadoAnterior: before?.estado,
        estadoNuevo: saved.estado,
        detalle: "Registro cargado o actualizado mediante CSV. Estado aplicado según las fechas de retiro y reintegro.",
        usuario: session.usuario,
      });
      if (before && before.estado !== saved.estado) {
        await logHistory({
          affiliateId: saved.id,
          documento: saved.numeroIdentificacion,
          nombre: saved.nombreAfiliado,
          accion: "CAMBIO_ESTADO",
          estadoAnterior: before.estado,
          estadoNuevo: saved.estado,
          detalle: "Cambio automático por las fechas registradas en el archivo importado.",
          usuario: session.usuario,
        });
      }
    } catch (error) {
      console.error("import row", error);
      errors.push(`${mapped.numeroIdentificacion}: error al guardar.`);
    }
  }
  return Response.json({ ok: true, inserted, updated, processed, errors: errors.slice(0, 12) });
}

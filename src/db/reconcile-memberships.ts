import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { affiliateHistory, affiliates } from "@/db/schema";
import { membershipStateFromDates } from "@/lib/membership-state";
import { formatDate } from "@/lib/affiliates";

/** Sincronización idempotente de registros anteriores con fechas y estado contradictorios. */
export async function reconcileMemberships(): Promise<void> {
  const rows = await db.select().from(affiliates);
  for (const row of rows) {
    if (!row.fechaRetiro && !row.fechaReintegro) continue;
    const estado = membershipStateFromDates(row);
    // RETIRADO es una clasificación manual del mismo libro inactivo.
    if (row.estado === estado || (row.estado === "RETIRADO" && estado === "DESAFILIADO")) continue;
    await db.transaction(async tx => {
      const [updated] = await tx.update(affiliates)
        .set({ estado, updatedAt: new Date() })
        .where(and(
          eq(affiliates.id, row.id),
          eq(affiliates.estado, row.estado),
          row.fechaRetiro ? eq(affiliates.fechaRetiro, row.fechaRetiro) : isNull(affiliates.fechaRetiro),
          row.fechaReintegro ? eq(affiliates.fechaReintegro, row.fechaReintegro) : isNull(affiliates.fechaReintegro),
        ))
        .returning({ id: affiliates.id });
      if (!updated) return;
      await tx.insert(affiliateHistory).values({
        affiliateId: row.id,
        documento: row.numeroIdentificacion,
        nombre: row.nombreAfiliado,
        accion: "CAMBIO_ESTADO",
        estadoAnterior: row.estado,
        estadoNuevo: estado,
        detalle: `Sincronización automática según fechas registradas. Retiro: ${formatDate(row.fechaRetiro) || "—"}. Reintegro: ${formatDate(row.fechaReintegro) || "—"}. Registro e historial conservados.`,
        usuario: "sistema",
      });
    });
  }
}

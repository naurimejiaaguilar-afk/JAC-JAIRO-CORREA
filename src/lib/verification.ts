import { createHash } from "node:crypto";
import type { Affiliate } from "@/db/schema";
import { normalizeEstado } from "@/lib/affiliates";

/**
 * Código diferente por estado y movimiento. Los códigos ya emitidos siguen
 * verificándose desde su registro histórico en certificate_logs.
 */
export function verificationCode(affiliate: Pick<Affiliate, "id" | "numeroIdentificacion" | "estado" | "fechaRetiro" | "fechaReintegro">): string {
  const estado = normalizeEstado(affiliate.estado);
  const movimiento = estado === "ACTIVO" ? affiliate.fechaReintegro || "afiliacion-inicial" : affiliate.fechaRetiro || "retiro-sin-fecha";
  const hash = createHash("sha256")
    .update(`${affiliate.id}-${affiliate.numeroIdentificacion}-jac-barrio-jairo-correa-${estado}-${movimiento}`)
    .digest("hex")
    .toUpperCase();
  return `JAC-${hash.slice(0, 4)}-${hash.slice(4, 8)}-${hash.slice(8, 12)}`;
}

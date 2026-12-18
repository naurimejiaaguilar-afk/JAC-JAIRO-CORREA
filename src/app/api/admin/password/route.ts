import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { apiGuard, hashPassword, verifyPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await apiGuard();
  if (!session) return Response.json({ ok: false, message: "No autorizado" }, { status: 401 });

  const body = (await request.json()) as { current?: string; nueva?: string };
  const current = body.current ?? "";
  const nueva = body.nueva ?? "";

  if (nueva.length < 6) {
    return Response.json({ ok: false, message: "La nueva contraseña debe tener al menos 6 caracteres." }, { status: 400 });
  }

  const [admin] = await db.select().from(admins).where(eq(admins.id, session.sub)).limit(1);
  if (!admin) return Response.json({ ok: false, message: "Usuario no encontrado." }, { status: 404 });

  if (!verifyPassword(current, admin.passwordHash)) {
    return Response.json({ ok: false, message: "La contraseña actual no es correcta." }, { status: 400 });
  }

  await db.update(admins).set({ passwordHash: hashPassword(nueva) }).where(eq(admins.id, admin.id));
  return Response.json({ ok: true, message: "Contraseña actualizada correctamente." });
}

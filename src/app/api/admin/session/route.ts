import { apiGuard } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Comprueba la sesión de PostgreSQL enviada por cookie o por cabecera. */
export async function GET() {
  const session = await apiGuard();
  const noStore = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie, Authorization, X-JAC-Session" };
  if (!session) {
    return Response.json({ ok: false, authenticated: false }, { status: 401, headers: noStore });
  }
  return Response.json({
    ok: true,
    authenticated: true,
    usuario: session.usuario,
    nombre: session.nombre,
    expiresAt: session.exp * 1000,
  }, { headers: noStore });
}

import { authenticate, createSession, isSameOriginRequest } from "@/lib/auth";
import { ensureSeed } from "@/db/seed";

export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store, max-age=0", Pragma: "no-cache" };

export async function POST(request: Request) {
  try {
    if (!(await isSameOriginRequest())) {
      return Response.json({ ok: false, message: "Origen no autorizado." }, { status: 403, headers: noStore });
    }
    const body = await request.json().catch(() => null) as { usuario?: unknown; password?: unknown } | null;
    const usuario = typeof body?.usuario === "string" ? body.usuario.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!usuario || !password || usuario.length > 60 || password.length > 256) {
      return Response.json({ ok: false, message: "Ingrese su usuario y contraseña." }, { status: 400, headers: noStore });
    }
    await ensureSeed();
    const admin = await authenticate(usuario, password);
    if (!admin) {
      return Response.json({ ok: false, message: "Usuario o contraseña incorrectos." }, { status: 401, headers: noStore });
    }
    const { accessToken, expiresAt } = await createSession(admin);
    return Response.json({
      ok: true,
      accessToken,
      session: { authenticated: true, usuario: admin.usuario, nombre: admin.nombre, expiresAt },
    }, { headers: noStore });
  } catch (error) {
    console.error("login error", error);
    return Response.json({ ok: false, message: "No fue posible iniciar sesión. Intente nuevamente." }, { status: 500, headers: noStore });
  }
}

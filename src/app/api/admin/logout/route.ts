import { apiGuard, destroySession, isSameOriginRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await apiGuard();
  if (!session && !(await isSameOriginRequest())) {
    return Response.json({ ok: false, message: "Origen no autorizado." }, { status: 403 });
  }
  await destroySession();
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

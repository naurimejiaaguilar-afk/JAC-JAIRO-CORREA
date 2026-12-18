import { withSessionToken } from "@/lib/auth";
import * as session from "@/app/api/admin/session/route";
import * as logout from "@/app/api/admin/logout/route";
import * as password from "@/app/api/admin/password/route";
import * as backup from "@/app/api/admin/respaldo/route";
import * as affiliates from "@/app/api/affiliates/route";
import * as affiliate from "@/app/api/affiliates/[id]/route";
import * as state from "@/app/api/affiliates/[id]/estado/route";
import * as history from "@/app/api/affiliates/[id]/history/route";
import * as csvImport from "@/app/api/affiliates/import/route";
import * as certificate from "@/app/api/certificado/route";
import * as requests from "@/app/api/solicitudes/route";
import * as requestUpdate from "@/app/api/solicitudes/[id]/route";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Handler = (request: Request, id: string) => Promise<Response>;
type Operation = { pattern: RegExp; handlers: Record<string, Handler> };
const context = (id: string) => ({ params: Promise.resolve({ id }) });

/** Lista cerrada: nunca realizar fetch a direcciones arbitrarias o reenviar credenciales fuera. */
const operations: Operation[] = [
  { pattern: /^\/api\/admin\/session$/, handlers: { GET: () => session.GET() } },
  { pattern: /^\/api\/admin\/logout$/, handlers: { POST: () => logout.POST() } },
  { pattern: /^\/api\/admin\/password$/, handlers: { POST: req => password.POST(req) } },
  { pattern: /^\/api\/admin\/respaldo$/, handlers: { GET: () => backup.GET() } },
  { pattern: /^\/api\/affiliates$/, handlers: { GET: req => affiliates.GET(req), POST: req => affiliates.POST(req) } },
  { pattern: /^\/api\/affiliates\/import$/, handlers: { POST: req => csvImport.POST(req) } },
  { pattern: /^\/api\/affiliates\/([1-9]\d*)$/, handlers: {
    GET: (req, id) => affiliate.GET(req, context(id)),
    PUT: (req, id) => affiliate.PUT(req, context(id)),
    DELETE: (req, id) => affiliate.DELETE(req, context(id)),
  } },
  { pattern: /^\/api\/affiliates\/([1-9]\d*)\/estado$/, handlers: { POST: (req, id) => state.POST(req, context(id)) } },
  { pattern: /^\/api\/affiliates\/([1-9]\d*)\/history$/, handlers: { GET: (req, id) => history.GET(req, context(id)) } },
  { pattern: /^\/api\/certificado$/, handlers: { GET: req => certificate.GET(req) } },
  { pattern: /^\/api\/solicitudes$/, handlers: { GET: () => requests.GET() } },
  { pattern: /^\/api\/solicitudes\/([1-9]\d*)$/, handlers: { PATCH: (req, id) => requestUpdate.PATCH(req, context(id)) } },
];

const noStore = { "Cache-Control": "private, no-store, max-age=0", Pragma: "no-cache" };
const fail = (message: string, status: number) => Response.json({ ok: false, message }, { status, headers: noStore });
const MAX_BODY_BYTES = 5 * 1024 * 1024;

/**
 * Transporte autenticado para navegadores o proxies que bloquean cookies y cabeceras.
 * El token viaja exclusivamente en el cuerpo JSON; se valida en PostgreSQL para cada petición.
 */
export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) return fail("Solicitud inválida.", 415);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return fail("El archivo es demasiado grande.", 413);
  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return fail("El archivo es demasiado grande.", 413);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fail("Solicitud inválida.", 400);
    body = parsed as Record<string, unknown>;
  } catch { return fail("Solicitud inválida.", 400); }

  if (typeof body.sessionToken !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(body.sessionToken)) return fail("Sesión no válida.", 401);
  if (typeof body.path !== "string" || !body.path.startsWith("/api/") || body.path.length > 2048) return fail("Operación no permitida.", 400);
  const target = new URL(body.path, "http://jac.internal");
  if (target.origin !== "http://jac.internal") return fail("Operación no permitida.", 400);
  const method = typeof body.method === "string" ? body.method.toUpperCase() : "GET";
  const operation = operations.find(item => item.pattern.test(target.pathname));
  if (!operation) return fail("Operación no permitida.", 404);
  const handler = operation.handlers[method];
  if (!handler) return fail("Método no permitido.", 405);
  const id = operation.pattern.exec(target.pathname)?.[1] ?? "";

  try {
    const result = await withSessionToken(body.sessionToken, async () => {
      const forwarded = new Request(target.href, {
        method,
        headers: { "Content-Type": "application/json", "User-Agent": request.headers.get("user-agent") ?? "" },
        ...(method !== "GET" ? { body: JSON.stringify(body.payload ?? null) } : {}),
      });
      return handler(forwarded, id);
    });
    if (!result) return fail("Su sesión finalizó. Ingrese nuevamente.", 401);
    const responseHeaders = new Headers(result.headers);
    for (const [key, value] of Object.entries(noStore)) responseHeaders.set(key, value);
    return new Response(result.body, { status: result.status, headers: responseHeaders });
  } catch (error) {
    // Nunca incluir tokens, contraseñas o cuerpos de peticiones en el registro.
    console.error("admin bridge operation failed", error instanceof Error ? error.name : "Error");
    return fail("No fue posible completar la operación. Intente nuevamente.", 500);
  }
}

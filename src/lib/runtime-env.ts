const CLOUDFLARE_CONTEXT_SYMBOL = Symbol.for("__cloudflare-context__");

type CloudflareHyperdriveBinding = {
  connectionString?: string;
};

type CloudflareContextShape = {
  env?: Record<string, unknown>;
  ctx?: {
    waitUntil?: (promise: Promise<unknown>) => void;
  };
};

export function readCloudflareContext(): CloudflareContextShape | undefined {
  return (globalThis as Record<symbol, CloudflareContextShape | undefined>)[CLOUDFLARE_CONTEXT_SYMBOL];
}

export function isCloudflareWorkersRuntime(): boolean {
  if (readCloudflareContext()?.env) return true;
  return typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";
}

/**
 * Lee una variable en tiempo de ejecución dando prioridad a los Secrets/Bindings
 * de Cloudflare Workers y cayendo luego a `process.env` (Node.js / Arena / .env).
 */
export function getRuntimeVar(name: string): string | undefined {
  const cfEnv = readCloudflareContext()?.env;
  const fromCf = cfEnv?.[name];
  if (typeof fromCf === "string" && fromCf.length > 0) {
    return fromCf;
  }
  const fromNode = process.env[name];
  if (typeof fromNode === "string" && fromNode.length > 0) {
    return fromNode;
  }
  return undefined;
}

/**
 * Resuelve la cadena de conexión a PostgreSQL en tiempo de ejecución:
 * 1) Binding HYPERDRIVE (recomendado en Cloudflare Workers).
 * 2) Secret / variable DATABASE_URL en Cloudflare Workers.
 * 3) Variable process.env.DATABASE_URL en Node.js / Arena.
 */
export function resolveDatabaseUrl(): string | undefined {
  const cfEnv = readCloudflareContext()?.env;
  const hyperdrive = cfEnv?.HYPERDRIVE as CloudflareHyperdriveBinding | undefined;
  if (typeof hyperdrive?.connectionString === "string" && hyperdrive.connectionString.length > 0) {
    return hyperdrive.connectionString;
  }
  return getRuntimeVar("DATABASE_URL");
}

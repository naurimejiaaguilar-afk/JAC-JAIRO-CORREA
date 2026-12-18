import { drizzle } from "drizzle-orm/node-postgres";
import { Client, Pool, type PoolClient, type QueryConfig, type QueryResult } from "pg";
import {
  isCloudflareWorkersRuntime,
  readCloudflareContext,
  resolveDatabaseUrl,
} from "@/lib/runtime-env";

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPostgresqlUrl?: string;
};

function requireConnectionString(): string {
  const url = resolveDatabaseUrl();
  if (!url) {
    throw new Error(
      "Falta configurar DATABASE_URL o el binding HYPERDRIVE en el entorno de ejecución.",
    );
  }
  return url;
}

function getNodePool(): Pool {
  const url = requireConnectionString();
  if (globalForDb.__arenaNextJsPostgresqlPool && globalForDb.__arenaNextJsPostgresqlUrl === url) {
    return globalForDb.__arenaNextJsPostgresqlPool;
  }
  const instance = new Pool({ connectionString: url });
  globalForDb.__arenaNextJsPostgresqlPool = instance;
  globalForDb.__arenaNextJsPostgresqlUrl = url;
  return instance;
}

function closeClientSafely(client: Client) {
  const closing = client.end().catch(() => {});
  const waitUntil = readCloudflareContext()?.ctx?.waitUntil;
  if (waitUntil) {
    try {
      waitUntil(closing);
      return;
    } catch {
      // Si no hay ExecutionContext activo, continúa sin fallar.
    }
  }
  return closing;
}

/**
 * Pool compatible con Drizzle para Node.js y Cloudflare Workers:
 * - En compilación (`next build`) nunca exige `DATABASE_URL` al importar el módulo.
 * - En Node.js reutiliza un `Pool` único por proceso.
 * - En Cloudflare Workers abre un `Client` por petición/consulta (o transacción) y lo cierra
 *   al terminar, evitando el error "Cannot perform I/O on behalf of a different request".
 *
 * El nombre de la clase incluye "Pool" porque `drizzle-orm/node-postgres` detecta transacciones
 * comprobando `constructor.name.includes("Pool")`.
 */
class RuntimePostgresPool {
  async query(queryTextOrConfig: string | QueryConfig<unknown[]>, values?: unknown[]): Promise<QueryResult> {
    if (!isCloudflareWorkersRuntime()) {
      const nodePool = getNodePool();
      return values !== undefined
        ? nodePool.query(queryTextOrConfig, values)
        : nodePool.query(queryTextOrConfig);
    }

    const client = new Client({ connectionString: requireConnectionString() });
    await client.connect();
    try {
      return values !== undefined
        ? await client.query(queryTextOrConfig, values)
        : await client.query(queryTextOrConfig);
    } finally {
      await client.end().catch(() => {});
    }
  }

  async connect(): Promise<PoolClient> {
    if (!isCloudflareWorkersRuntime()) {
      return getNodePool().connect();
    }

    const client = new Client({ connectionString: requireConnectionString() });
    await client.connect();
    const poolClient = client as unknown as PoolClient & { release: () => void };
    poolClient.release = () => {
      void closeClientSafely(client);
    };
    return poolClient;
  }
}

const runtimePool = new RuntimePostgresPool();

export const pool = runtimePool as unknown as Pool;
export const db = drizzle(pool);

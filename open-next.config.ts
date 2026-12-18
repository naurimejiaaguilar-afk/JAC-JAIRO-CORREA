import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({
  // Todas las rutas de la plataforma usan renderizado dinámico (`force-dynamic`) contra PostgreSQL.
  // Usar caché de solo lectura sobre Static Assets evita requerir un bucket R2 o Durable Objects,
  // manteniendo compatibilidad con el plan gratuito de Cloudflare Workers.
  incrementalCache: staticAssetsIncrementalCache,
});

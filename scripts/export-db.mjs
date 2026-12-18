import nextEnv from "@next/env";
import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd());

const sourceUrl = process.env.SOURCE_DATABASE_URL || process.env.DATABASE_URL;
if (!sourceUrl) {
  console.error("Falta SOURCE_DATABASE_URL o DATABASE_URL para exportar los datos.");
  process.exit(1);
}

const outFile = process.argv[2] || "respaldo-migracion.json";
const pool = new pg.Pool({ connectionString: sourceUrl });

try {
  const client = await pool.connect();
  try {
    // Lectura estricta: garantiza que nunca se modifique ni borre nada en la base origen.
    await client.query("BEGIN READ ONLY");
    const [admins, affiliates, affiliateHistory, certificateLogs, solicitudes] = await Promise.all([
      client.query("SELECT id, usuario, nombre, password_hash, created_at FROM admins ORDER BY id"),
      client.query("SELECT * FROM affiliates ORDER BY id"),
      client.query("SELECT * FROM affiliate_history ORDER BY id"),
      client.query("SELECT * FROM certificate_logs ORDER BY id"),
      client.query("SELECT * FROM solicitudes ORDER BY id"),
    ]);
    await client.query("COMMIT");

    const payload = {
      format: "jac-jairo-correa-pg-export-v1",
      exportedAt: new Date().toISOString(),
      counts: {
        admins: admins.rows.length,
        affiliates: affiliates.rows.length,
        affiliate_history: affiliateHistory.rows.length,
        certificate_logs: certificateLogs.rows.length,
        solicitudes: solicitudes.rows.length,
      },
      tables: {
        admins: admins.rows,
        affiliates: affiliates.rows,
        affiliate_history: affiliateHistory.rows,
        certificate_logs: certificateLogs.rows,
        solicitudes: solicitudes.rows,
      },
    };

    const dest = path.resolve(process.cwd(), outFile);
    await fs.writeFile(dest, JSON.stringify(payload, null, 2), "utf8");
    console.log("Exportación de solo lectura completada en:", path.basename(dest));
    console.log("Totales exportados:", payload.counts);
    console.log("La base de datos origen no fue modificada.");
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}

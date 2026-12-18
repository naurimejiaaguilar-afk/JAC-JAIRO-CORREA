import fs from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const targetUrl = process.env.TARGET_DATABASE_URL;
if (!targetUrl) {
  console.error("Falta TARGET_DATABASE_URL. Ejemplo: TARGET_DATABASE_URL='postgresql://...' node scripts/import-db.mjs respaldo-migracion.json");
  process.exit(1);
}

const inputFile = process.argv[2] || "respaldo-migracion.json";
const raw = await fs.readFile(path.resolve(process.cwd(), inputFile), "utf8");
const data = JSON.parse(raw);

if (data?.format !== "jac-jairo-correa-pg-export-v1" || !data?.tables) {
  console.error("El archivo no tiene el formato esperado de exportación.");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: targetUrl });

async function syncSequence(client, tableName) {
  await client.query(
    `SELECT setval(pg_get_serial_sequence($1, 'id'), COALESCE((SELECT MAX(id) FROM ${tableName}), 1), (SELECT COUNT(*) > 0 FROM ${tableName}))`,
    [tableName],
  );
}

try {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const row of data.tables.admins ?? []) {
      await client.query(
        `INSERT INTO admins (id, usuario, nombre, password_hash, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (usuario) DO NOTHING`,
        [row.id, row.usuario, row.nombre, row.password_hash, row.created_at],
      );
    }

    for (const row of data.tables.affiliates ?? []) {
      await client.query(
        `INSERT INTO affiliates (
           id, numero_identificacion, fecha_afiliacion, estado, nombre_afiliado,
           lugar_expedicion, fecha_nacimiento, tiempo_residencia, fecha_retiro,
           fecha_reintegro, consecutivo, numero_registro, folio, observacion,
           telefono, direccion, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         ON CONFLICT (numero_identificacion) DO NOTHING`,
        [
          row.id,
          row.numero_identificacion,
          row.fecha_afiliacion,
          row.estado,
          row.nombre_afiliado,
          row.lugar_expedicion,
          row.fecha_nacimiento,
          row.tiempo_residencia,
          row.fecha_retiro,
          row.fecha_reintegro,
          row.consecutivo,
          row.numero_registro,
          row.folio,
          row.observacion,
          row.telefono,
          row.direccion,
          row.created_at,
          row.updated_at,
        ],
      );
    }

    for (const row of data.tables.affiliate_history ?? []) {
      await client.query(
        `INSERT INTO affiliate_history (
           id, affiliate_id, documento, nombre, accion, detalle,
           estado_anterior, estado_nuevo, usuario, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.affiliate_id,
          row.documento,
          row.nombre,
          row.accion,
          row.detalle,
          row.estado_anterior,
          row.estado_nuevo,
          row.usuario,
          row.created_at,
        ],
      );
    }

    for (const row of data.tables.certificate_logs ?? []) {
      await client.query(
        `INSERT INTO certificate_logs (
           id, affiliate_id, documento, nombre, codigo_verificacion,
           origen, estado, ip, user_agent, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.affiliate_id,
          row.documento,
          row.nombre,
          row.codigo_verificacion,
          row.origen,
          row.estado,
          row.ip,
          row.user_agent,
          row.created_at,
        ],
      );
    }

    for (const row of data.tables.solicitudes ?? []) {
      await client.query(
        `INSERT INTO solicitudes (
           id, affiliate_id, documento, nombre, telefono, tipo,
           mensaje, estado, respuesta, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (id) DO NOTHING`,
        [
          row.id,
          row.affiliate_id,
          row.documento,
          row.nombre,
          row.telefono,
          row.tipo,
          row.mensaje,
          row.estado,
          row.respuesta,
          row.created_at,
          row.updated_at,
        ],
      );
    }

    for (const table of ["admins", "affiliates", "affiliate_history", "certificate_logs", "solicitudes"]) {
      await syncSequence(client, table);
    }

    await client.query("COMMIT");

    const counts = await client.query(`
      SELECT 'admins' AS tabla, count(*)::int AS total FROM admins
      UNION ALL SELECT 'affiliates', count(*)::int FROM affiliates
      UNION ALL SELECT 'affiliate_history', count(*)::int FROM affiliate_history
      UNION ALL SELECT 'certificate_logs', count(*)::int FROM certificate_logs
      UNION ALL SELECT 'solicitudes', count(*)::int FROM solicitudes
    `);
    console.log("Importación completada en la nueva base de datos:");
    console.table(counts.rows);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}

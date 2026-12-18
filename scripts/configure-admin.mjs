import nextEnv from "@next/env";
import { randomBytes, scryptSync } from "node:crypto";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";

nextEnv.loadEnvConfig(process.cwd());
const usuario = process.env.JAC_ADMIN_USERNAME?.trim();
const password = process.env.JAC_ADMIN_PASSWORD;
if (!usuario || !password || !process.env.DATABASE_URL) throw new Error("Falta la configuración privada del administrador o de PostgreSQL.");
const salt = randomBytes(16).toString("hex");
const hash = `scrypt$${salt}$${scryptSync(password, salt, 64).toString("hex")}`;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool);
try {
  await db.transaction(async tx => {
    // Revocar accesos anteriores al aplicar explícitamente esta configuración.
    await tx.execute(sql`delete from admin_sessions`);
    await tx.execute(sql`delete from admins where usuario <> ${usuario}`);
    await tx.execute(sql`insert into admins (usuario,nombre,password_hash) values (${usuario},'Administrador JAC Barrio Jairo Correa',${hash}) on conflict (usuario) do update set password_hash=excluded.password_hash,nombre=excluded.nombre`);
  });
  console.log("Administrador único configurado; credenciales anteriores y sesiones antiguas retiradas.");
  const result = await db.execute(sql`select usuario from admins`);
  console.log("Usuario autorizado:", result.rows[0]?.usuario, "· Total de administradores:", result.rows.length);
} finally {
  await pool.end();
}

# Despliegue en Cloudflare Workers con PostgreSQL propio

Guía para publicar **JAC Barrio Jairo Correa** fuera de Arena usando el repositorio de GitHub y Cloudflare Workers (`@opennextjs/cloudflare` + `wrangler`).

---

## 1. Por qué ocurría `DATABASE_URL is required`

En Arena la aplicación se conecta al PostgreSQL local configurado en `.env` (`DATABASE_URL`). Antes de esta adaptación:
1. `src/db/index.ts` lanzaba `throw new Error("DATABASE_URL is required")` al importar el módulo, haciendo fallar la compilación cuando `DATABASE_URL` solo existía como secreto de ejecución.
2. `pg.Pool` reutilizaba conexiones en ámbito global, lo cual en Cloudflare Workers falla en la segunda petición con *"Cannot perform I/O on behalf of a different request"*.
3. Los PDFs leían el escudo usando `node:fs` desde `public/`, que no existe en el sistema de archivos del Worker.

Todo lo anterior ya fue adaptado para funcionar tanto en Node.js como en Cloudflare Workers (`workerd`).

---

## 2. Crear una base de datos PostgreSQL propia

Cloudflare Workers no incluye un PostgreSQL interno gratuito, por lo que necesitas un PostgreSQL externo accesible por red (opciones con plan gratuito sin tarjeta para iniciar):
- **Neon** (https://neon.tech) — PostgreSQL serverless compatible con `pg` y Cloudflare Hyperdrive.
- **Supabase** (https://supabase.com) — PostgreSQL administrado.

Al crear el proyecto obtendrás una cadena de conexión con SSL, por ejemplo:
`postgresql://usuario:contrasena@ep-ejemplo.us-east-2.aws.neon.tech/neondb?sslmode=require`

---

## 3. Crear tablas y trasladar los datos sin tocar la base original

### Paso A — Aplicar el esquema en tu nuevo PostgreSQL
```bash
DATABASE_URL="TU_NUEVA_CADENA_POSTGRES" npx drizzle-kit push
```

### Paso B — Exportar los datos actuales (solo lectura, sin modificar Arena)
En el entorno actual (donde `.env` apunta a la base original):
```bash
node scripts/export-db.mjs respaldo-migracion.json
```
*(Alternativa con `pg_dump`, solo si tienes acceso directo al puerto PostgreSQL)*:
```bash
pg_dump --no-owner --no-privileges --data-only \
  --table=admins --table=affiliates --table=affiliate_history \
  --table=certificate_logs --table=solicitudes \
  "$SOURCE_DATABASE_URL" > datos-jac.sql
```

### Paso C — Importar los datos a tu nueva base PostgreSQL
```bash
TARGET_DATABASE_URL="TU_NUEVA_CADENA_POSTGRES" node scripts/import-db.mjs respaldo-migracion.json
```
*(Este script es idempotente: no sobrescribe registros existentes y ajusta las secuencias `id` automáticamente).*

Luego **borra** `respaldo-migracion.json` de tu computador cuando confirmes que los datos están en la nueva base (y nunca lo subas a GitHub).

---

## 4. Variables de entorno necesarias

| Variable | Tipo | Dónde va | Obligatoria en compilación | Obligatoria en ejecución |
|---|---|---|---|---|
| `DATABASE_URL` | Secreto | Cloudflare Secret (o binding `HYPERDRIVE`) | No | Sí |
| `JAC_ADMIN_USERNAME` | Variable | `wrangler.jsonc` (`vars`) | No | No (por defecto `1039697752`) |
| `JAC_ADMIN_PASSWORD` | Secreto | Cloudflare Secret | No | Solo si la tabla `admins` está vacía |

*(Los valores reales nunca se guardan en el repositorio: `.env`, `.env.*` y `.dev.vars` están ignorados en `.gitignore`).*

---

## 5. Comandos para compilar, probar localmente y publicar en Cloudflare

### En tu PC (con Node.js 20+ y sesión iniciada en Cloudflare)
```bash
# 1. Instalar dependencias
npm ci

# 2. Compilar el Worker con OpenNext para Cloudflare
npx opennextjs-cloudflare build

# 3. (Opcional) Probar localmente en el runtime real de Workers (workerd)
#    Copia .dev.vars.example a .dev.vars y pon tu DATABASE_URL de pruebas antes de ejecutar:
npx opennextjs-cloudflare preview

# 4. Cargar secretos en Cloudflare Workers (solo la primera vez o al cambiarlos)
npx wrangler login
npx wrangler secret put DATABASE_URL
npx wrangler secret put JAC_ADMIN_PASSWORD

# 5. Publicar en Cloudflare Workers
npx opennextjs-cloudflare deploy
```

### Desde GitHub + Cloudflare Workers Builds (CI/CD automático)
En el panel de Cloudflare → **Workers & Pages** → tu Worker (`jac-jairo-correa`) conectado a `https://github.com/naurimejiaaguilar-afk/JAC-JAIRO-CORREA`:
- **Build command**: `npx opennextjs-cloudflare build`
- **Deploy command**: `npx opennextjs-cloudflare deploy`
- **Variables and Secrets** (en Settings del Worker): agrega `DATABASE_URL` (Secret) y `JAC_ADMIN_PASSWORD` (Secret).

### (Opcional) Usar Cloudflare Hyperdrive para menor latencia
Si creas un recurso Hyperdrive apuntando a tu PostgreSQL:
```bash
npx wrangler hyperdrive create jac-postgres --connection-string="TU_NUEVA_CADENA_POSTGRES"
```
Descomenta el bloque `"hyperdrive"` en `wrangler.jsonc` con el `id` que te devuelva ese comando. La aplicación detecta `HYPERDRIVE` automáticamente antes que `DATABASE_URL`.

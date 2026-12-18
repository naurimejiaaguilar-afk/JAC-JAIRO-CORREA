import { count, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { affiliateHistory, affiliates, admins, type NewAffiliate } from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { reconcileMemberships } from "@/db/reconcile-memberships";
import { getAdminUsername, getInitialAdminPassword } from "@/lib/admin-config";
import { isCloudflareWorkersRuntime } from "@/lib/runtime-env";

const seedAffiliates: NewAffiliate[] = [
  {
    numeroIdentificacion: "45849203",
    fechaAfiliacion: "2004-04-09",
    estado: "ACTIVO",
    nombreAfiliado: "RUBIELA DE JESUS JARAMILLO MEJIA",
    lugarExpedicion: "PUERTO SERVIEZ",
    fechaNacimiento: "1966-10-01",
    tiempoResidencia: "22 AÑOS 8 MESES",
    consecutivo: 1,
    numeroRegistro: 1,
    folio: "2 V-3",
    observacion: "Afiliación registrada en el libro virtual del barrio Jairo Correa.",
    telefono: "3100000001",
    direccion: "Cra 4 # 8-31, Barrio Jairo Correa",
  },
  {
    numeroIdentificacion: "71025360",
    fechaAfiliacion: "2004-04-12",
    estado: "ACTIVO",
    nombreAfiliado: "LUIS ALBERTO MOSQUERA CUESTA",
    lugarExpedicion: "PUERTO SERVIEZ",
    fechaNacimiento: "1971-02-18",
    tiempoResidencia: "22 AÑOS 8 MESES",
    consecutivo: 2,
    numeroRegistro: 2,
    folio: "2 V-3",
    telefono: "3100000002",
    direccion: "Cra 5 # 9-18, Barrio Jairo Correa",
  },
  {
    numeroIdentificacion: "1020458712",
    fechaAfiliacion: "2006-08-20",
    estado: "ACTIVO",
    nombreAfiliado: "MARIA ELENA OSPINA RESTREPO",
    lugarExpedicion: "PUERTO BOYACA",
    fechaNacimiento: "1984-05-30",
    consecutivo: 3,
    numeroRegistro: 3,
    folio: "4 V-7",
    telefono: "3100000003",
  },
  {
    numeroIdentificacion: "80124567",
    fechaAfiliacion: "2009-03-02",
    estado: "ACTIVO",
    nombreAfiliado: "JOSE ANTONIO VALDES QUINTERO",
    lugarExpedicion: "PUERTO SERVIEZ",
    fechaNacimiento: "1978-11-12",
    consecutivo: 4,
    numeroRegistro: 4,
    folio: "6 V-2",
  },
  {
    numeroIdentificacion: "1090123456",
    fechaAfiliacion: "2015-09-14",
    estado: "ACTIVO",
    nombreAfiliado: "YULIANA ANDREA HERRERA PALACIO",
    lugarExpedicion: "PUERTO SERVIEZ",
    fechaNacimiento: "1998-07-22",
    consecutivo: 5,
    numeroRegistro: 5,
    folio: "9 V-4",
  },
  {
    numeroIdentificacion: "71236985",
    fechaAfiliacion: "2012-06-08",
    estado: "DESAFILIADO",
    nombreAfiliado: "CARLOS MARIO BEDOYA TAMAYO",
    lugarExpedicion: "PUERTO SERVIEZ",
    fechaNacimiento: "1969-01-09",
    fechaRetiro: "2023-11-30",
    consecutivo: 6,
    numeroRegistro: 6,
    folio: "11 V-1",
    observacion: "Desafiliación solicitada por cambio de domicilio.",
  },
  {
    numeroIdentificacion: "5204578",
    fechaAfiliacion: "2010-01-25",
    estado: "DESAFILIADO",
    nombreAfiliado: "GLORIA INES ARISTIZABAL VELEZ",
    lugarExpedicion: "PUERTO SERVIEZ",
    fechaNacimiento: "1963-03-17",
    fechaRetiro: "2021-08-05",
    consecutivo: 7,
    numeroRegistro: 7,
    folio: "12 V-2",
    observacion: "Fallecimiento reportado por la familia.",
  },
  {
    numeroIdentificacion: "1017234567",
    fechaAfiliacion: "2018-04-03",
    estado: "ACTIVO",
    nombreAfiliado: "ANDERSON DAVID CUERO PERTUZ",
    lugarExpedicion: "PUERTO SERVIEZ",
    fechaNacimiento: "2001-12-05",
    consecutivo: 8,
    numeroRegistro: 8,
    folio: "14 V-3",
  },
];

let seedCompleted = false;
let seedPromise: Promise<void> | null = null;

async function runSeed() {
  const usuario = getAdminUsername();
  const [existingAdmin] = await db.select({ id: admins.id }).from(admins).where(eq(admins.usuario, usuario)).limit(1);
  if (!existingAdmin) {
    await db.insert(admins).values({
      usuario,
      nombre: "Administrador JAC Barrio Jairo Correa",
      passwordHash: hashPassword(getInitialAdminPassword()),
    }).onConflictDoNothing({ target: admins.usuario });
  }
  // Solo la cuenta configurada por el propietario puede administrar la plataforma.
  await db.delete(admins).where(ne(admins.usuario, usuario));

  const [affiliateCount] = await db.select({ value: count() }).from(affiliates);
  if (Number(affiliateCount?.value ?? 0) === 0) {
    await db.insert(affiliates).values(seedAffiliates);
  }

  // Historial inicial: un registro por afiliado (y su retiro si aplica).
  const [historyCount] = await db.select({ value: count() }).from(affiliateHistory);
  if (Number(historyCount?.value ?? 0) === 0) {
    const all = await db.select().from(affiliates);
    const entries: (typeof affiliateHistory.$inferInsert)[] = [];
    for (const row of all) {
      entries.push({
        affiliateId: row.id,
        documento: row.numeroIdentificacion,
        nombre: row.nombreAfiliado,
        accion: "REGISTRO",
        detalle: `Afiliación registrada en el libro virtual (folio ${row.folio || "—"}).`,
        estadoNuevo: "ACTIVO",
        usuario: "sistema",
        createdAt: row.fechaAfiliacion ? new Date(`${row.fechaAfiliacion}T12:00:00`) : row.createdAt,
      });
      if (row.estado !== "ACTIVO") {
        entries.push({
          affiliateId: row.id,
          documento: row.numeroIdentificacion,
          nombre: row.nombreAfiliado,
          accion: "CAMBIO_ESTADO",
          detalle: row.observacion || "Retiro registrado en el libro virtual.",
          estadoAnterior: "ACTIVO",
          estadoNuevo: row.estado,
          usuario: "sistema",
          createdAt: row.fechaRetiro ? new Date(`${row.fechaRetiro}T12:00:00`) : row.updatedAt,
        });
      }
    }
    if (entries.length > 0) await db.insert(affiliateHistory).values(entries);
  }
  await reconcileMemberships();
}

/** Idempotente: conserva únicamente el administrador autorizado y prepara el libro. */
export async function ensureSeed(): Promise<void> {
  if (seedCompleted) return;
  if (isCloudflareWorkersRuntime()) {
    // En Cloudflare Workers cada petición debe abrir su propia E/S (sin compartir promesas entre peticiones).
    await runSeed();
    seedCompleted = true;
    return;
  }
  if (!seedPromise) {
    seedPromise = runSeed()
      .then(() => {
        seedCompleted = true;
      })
      .catch((error) => {
        seedPromise = null;
        throw error;
      });
  }
  return seedPromise;
}


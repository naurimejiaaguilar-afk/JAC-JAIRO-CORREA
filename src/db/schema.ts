import {
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * Administradores de la plataforma.
 * Ingresan con usuario y contraseña para cargar/editar la base de datos.
 */
export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  usuario: varchar("usuario", { length: 60 }).notNull().unique(),
  nombre: varchar("nombre", { length: 120 }).notNull().default(""),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Sesiones revocables: solo se guarda el hash del identificador aleatorio. */
export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: serial("id").primaryKey(),
    adminId: integer("admin_id").notNull().references(() => admins.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admin_sessions_admin_idx").on(table.adminId), index("admin_sessions_expires_idx").on(table.expiresAt)],
);

/**
 * Libro virtual de afiliados (modelo del libro en Excel).
 */
export const affiliates = pgTable(
  "affiliates",
  {
    id: serial("id").primaryKey(),
    // No. IDENTIFICACIÓN
    numeroIdentificacion: varchar("numero_identificacion", { length: 40 }).notNull().unique(),
    // FECHA DE AFILIACIÓN
    fechaAfiliacion: date("fecha_afiliacion", { mode: "string" }),
    // ESTADO (ACTIVO / DESAFILIADO / RETIRADO)
    estado: varchar("estado", { length: 20 }).notNull().default("ACTIVO"),
    // NOMBRE DEL AFILIADO
    nombreAfiliado: varchar("nombre_afiliado", { length: 160 }).notNull(),
    // LUGAR DE EXPEDICIÓN DE DOCUMENTO
    lugarExpedicion: varchar("lugar_expedicion", { length: 120 }).notNull().default(""),
    // FECHA DE NACIMIENTO
    fechaNacimiento: date("fecha_nacimiento", { mode: "string" }),
    // T. DE RESIDENCIA (texto libre, ej: 22 AÑOS 8 MESES)
    tiempoResidencia: varchar("tiempo_residencia", { length: 80 }).notNull().default(""),
    // FECHA DE RETIRO
    fechaRetiro: date("fecha_retiro", { mode: "string" }),
    // FECHA DE REINTEGRO
    fechaReintegro: date("fecha_reintegro", { mode: "string" }),
    // No. CONSECUTIVO
    consecutivo: integer("consecutivo"),
    // No. REGISTRO
    numeroRegistro: integer("numero_registro"),
    // No. FOLIO
    folio: varchar("folio", { length: 40 }).notNull().default(""),
    // OBSERVACIÓN
    observacion: text("observacion").notNull().default(""),
    // Datos de contacto opcionales (útiles para la JAC)
    telefono: varchar("telefono", { length: 40 }).notNull().default(""),
    direccion: varchar("direccion", { length: 160 }).notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("affiliates_estado_idx").on(table.estado),
    index("affiliates_nombre_idx").on(table.nombreAfiliado),
  ],
);

/**
 * Historial de certificados descargados (auditoría).
 */
export const certificateLogs = pgTable(
  "certificate_logs",
  {
    id: serial("id").primaryKey(),
    affiliateId: integer("affiliate_id").notNull(),
    documento: varchar("documento", { length: 40 }).notNull(),
    nombre: varchar("nombre", { length: 160 }).notNull().default(""),
    codigoVerificacion: varchar("codigo_verificacion", { length: 40 }).notNull().default(""),
    // AFILIADO (portal público) o ADMIN (panel)
    origen: varchar("origen", { length: 20 }).notNull().default("AFILIADO"),
    estado: varchar("estado", { length: 20 }).notNull().default(""),
    ip: varchar("ip", { length: 60 }).notNull().default(""),
    userAgent: varchar("user_agent", { length: 200 }).notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("certificate_logs_affiliate_idx").on(table.affiliateId),
    index("certificate_logs_codigo_idx").on(table.codigoVerificacion),
  ],
);

/**
 * Historial de cada afiliado: registro, cambios de estado, ediciones,
 * importaciones y eliminaciones. Permite consultar la trazabilidad completa.
 */
export const affiliateHistory = pgTable(
  "affiliate_history",
  {
    id: serial("id").primaryKey(),
    affiliateId: integer("affiliate_id").notNull(),
    documento: varchar("documento", { length: 40 }).notNull().default(""),
    nombre: varchar("nombre", { length: 160 }).notNull().default(""),
    // REGISTRO | ACTUALIZACION | CAMBIO_ESTADO | IMPORTACION | ELIMINACION
    accion: varchar("accion", { length: 30 }).notNull(),
    detalle: text("detalle").notNull().default(""),
    estadoAnterior: varchar("estado_anterior", { length: 20 }).notNull().default(""),
    estadoNuevo: varchar("estado_nuevo", { length: 20 }).notNull().default(""),
    usuario: varchar("usuario", { length: 60 }).notNull().default("sistema"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("affiliate_history_affiliate_idx").on(table.affiliateId)],
);

/**
 * Solicitudes enviadas por los afiliados desde el portal público
 * (actualización de datos, reintegro, constancias, etc.).
 */
export const solicitudes = pgTable("solicitudes", {
  id: serial("id").primaryKey(),
  affiliateId: integer("affiliate_id"),
  documento: varchar("documento", { length: 40 }).notNull(),
  nombre: varchar("nombre", { length: 160 }).notNull().default(""),
  telefono: varchar("telefono", { length: 40 }).notNull().default(""),
  tipo: varchar("tipo", { length: 40 }).notNull(),
  mensaje: text("mensaje").notNull().default(""),
  // PENDIENTE | ATENDIDA | RECHAZADA
  estado: varchar("estado", { length: 20 }).notNull().default("PENDIENTE"),
  respuesta: text("respuesta").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AffiliateHistory = typeof affiliateHistory.$inferSelect;
export type Solicitud = typeof solicitudes.$inferSelect;
export type CertificateLog = typeof certificateLogs.$inferSelect;

export type Affiliate = typeof affiliates.$inferSelect;
export type NewAffiliate = typeof affiliates.$inferInsert;
export type Admin = typeof admins.$inferSelect;

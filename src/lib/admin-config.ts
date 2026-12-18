/** Configuración privada del único administrador autorizado. Nunca importar desde componentes de cliente. */
export function getAdminUsername(): string {
  // El identificador no es un secreto. La contraseña se verifica siempre contra su hash en PostgreSQL.
  // Esto conserva el acceso de la cuenta existente si el entorno de vista previa regenera el archivo .env.
  return process.env.JAC_ADMIN_USERNAME?.trim() || "1039697752";
}

export function getInitialAdminPassword(): string {
  const password = process.env.JAC_ADMIN_PASSWORD;
  if (!password) throw new Error("JAC_ADMIN_PASSWORD debe estar configurado en el servidor.");
  return password;
}

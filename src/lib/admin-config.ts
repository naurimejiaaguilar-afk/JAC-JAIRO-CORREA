import { getRuntimeVar } from "@/lib/runtime-env";

/** Configuración privada del único administrador autorizado. Nunca importar desde componentes de cliente. */
export function getAdminUsername(): string {
  // El identificador no es un secreto. La contraseña se verifica siempre contra su hash en PostgreSQL.
  return getRuntimeVar("JAC_ADMIN_USERNAME")?.trim() || "1039697752";
}

export function getInitialAdminPassword(): string {
  const password = getRuntimeVar("JAC_ADMIN_PASSWORD");
  if (!password) {
    throw new Error(
      "JAC_ADMIN_PASSWORD debe estar configurado en el servidor cuando la tabla admins está vacía.",
    );
  }
  return password;
}

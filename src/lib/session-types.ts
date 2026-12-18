/** Datos públicos de la sesión. Nunca incluye la contraseña. */
export type ClientSession = {
  authenticated: true;
  usuario: string;
  nombre: string;
  expiresAt: number;
};

export type LoginResult = {
  ok: boolean;
  message?: string;
  accessToken?: string;
  session?: ClientSession;
};

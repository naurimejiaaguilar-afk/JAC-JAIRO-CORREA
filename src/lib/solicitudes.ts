export const TIPOS_SOLICITUD = [
  "ACTUALIZACION_DATOS",
  "REINTEGRO",
  "CORRECCION_CERTIFICADO",
  "DESAFILIACION",
  "OTRA",
] as const;

export type TipoSolicitud = (typeof TIPOS_SOLICITUD)[number];

export const TIPO_LABELS: Record<string, string> = {
  ACTUALIZACION_DATOS: "Actualizar mis datos",
  REINTEGRO: "Solicitar reintegro",
  CORRECCION_CERTIFICADO: "Corregir mi certificado",
  DESAFILIACION: "Solicitar desafiliación",
  OTRA: "Otra solicitud",
};

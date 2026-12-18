import { normalizeEstado } from "@/lib/affiliates";

export type CertificateKind = "afiliacion" | "desafiliacion";

/** Una única definición para PDF, portal público y panel administrativo. */
export function certificateInfo(estado: string) {
  const active = normalizeEstado(estado) === "ACTIVO";
  return active ? {
    kind: "afiliacion" as const,
    title: "Certificado de afiliación",
    pdfTitle: "CERTIFICADO DE AFILIACIÓN",
    downloadLabel: "Descargar certificado de afiliación",
    filenamePrefix: "certificado-afiliacion",
  } : {
    kind: "desafiliacion" as const,
    title: "Carta de desafiliación",
    pdfTitle: "CARTA DE DESAFILIACIÓN",
    downloadLabel: "Descargar carta de desafiliación",
    filenamePrefix: "carta-desafiliacion",
  };
}

export function isCertificateKind(value: string): value is CertificateKind {
  return value === "afiliacion" || value === "desafiliacion";
}

import type { CSSProperties } from "react";

type Props = {
  className?: string;
  style?: CSSProperties;
  alt?: string;
};

/**
 * Escudo oficial de Acción Comunal Colombia (aprobado en el IV Congreso
 * Nacional de Villavicencio, 1974). Archivo oficial CC0, sin modificaciones.
 */
export function JacLogo({ className = "h-16 w-auto", style, alt = "Escudo oficial de Acción Comunal Colombia" }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/images/escudo-accion-comunal.svg" alt={alt} className={className} style={style} />
  );
}

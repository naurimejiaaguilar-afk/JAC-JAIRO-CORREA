/**
 * Identidad institucional de la junta. Cambiar aquí actualiza toda la
 * plataforma (escudo, certificados, cartas, correos, textos legales).
 */
export const JUNTA = {
  nombreCorto: "JAC Barrio Jairo Correa",
  nombreLargo: "JAC BARRIO JAIRO CORREA",
  lema: "DESARROLLO Y CULTURA",
  versiculo: "2Crónicas 7:14",
  municipio: "Puerto Serviez, Puerto Boyacá",
  departamento: "Boyacá, Colombia",
  expedicion: "Puerto Serviez, Puerto Boyacá, Boyacá",
  firmanteUno: "PRESIDENTE (A)",
  firmanteDos: "SECRETARIA (A)",
  redes: "jacbarriojairocorrea",
  /** Encabezado de las cartas (membrete). Edite aquí los datos de su junta. */
  cartaEncabezado: [
    "JUNTA DE ACCIÓN COMUNAL BARRIO JAIRO CORREA VEREDA PUERTO SERVIEZ",
    "PERSONERIA JURIDICA No. 002 DEL 10 DE FEBRERO DEL 1995, FUE REGISTRADO CON",
    "NUMERAL 146 NIT: 820000525-1",
  ],
  /** Firmantes de las cartas. Edite nombres y cédulas aquí. */
  cartaFirmaUno: { nombre: "JHON JAMES GALVIS PEÑA", cedula: "C.C. 1.096.111.733", cargo: "PRESIDENTE J.A.C JAIRO CORREA" },
  cartaFirmaDos: { nombre: "JUAN CARLOS GIRALDO", cedula: "C.C. 1.095.286.158", cargo: "SECRETARIO J.A.C JAIRO CORREA" },
  /** Días de semana en español para la fecha de expedición. */
  diasSemana: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const,
} as const;

/** Frase de encabezado del libro virtual. */
export const LIBRO_TITULO = "LIBRO VIRTUAL DE AFILIADOS";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { JUNTA } from "@/lib/junta";
import type { Affiliate } from "@/db/schema";
import {
  edadAfiliado,
  formatDate,
  formatLongDate,
  normalizeEstado,
  tiempoDeResidencia,
} from "@/lib/affiliates";
import { verificationCode } from "@/lib/verification";
import { certificateInfo } from "@/lib/certificate-kind";

const NAVY = rgb(0.06, 0.15, 0.35);
const RED = rgb(0.78, 0.09, 0.09);
const GREEN = rgb(0.05, 0.49, 0.27);
const YELLOW = rgb(1, 0.83, 0.25);
const LIGHT = rgb(0.93, 0.95, 0.97);
const GRAY = rgb(0.35, 0.38, 0.42);
const DARK = rgb(0.11, 0.13, 0.16);
const WHITE = rgb(1, 1, 1);

const PAGE_W = 595.28;
const PAGE_H = 841.89;

function titleCase(value: string): string {
  const lower = value.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Dibuja el escudo oficial de Acción Comunal Colombia (imagen oficial CC0). */
async function drawShieldFull(pdf: PDFDocument, page: PDFPage, x: number, y: number, h: number) {
  const pngBytes = await readFile(path.join(process.cwd(), "public", "images", "escudo-accion-comunal.png"));
  const image = await pdf.embedPng(pngBytes);
  const w = (h * 740) / 1010; // proporción original del escudo
  page.drawImage(image, { x, y, width: w, height: h });
}

export async function buildCertificatePdf(affiliate: Affiliate): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const estado = normalizeEstado(affiliate.estado);
  const active = estado === "ACTIVO";
  const info = certificateInfo(estado);
  pdf.setTitle(`${info.title} - ${affiliate.nombreAfiliado}`);
  pdf.setAuthor(`${JUNTA.nombreLargo} - ${titleCase(JUNTA.lema)}`);
  pdf.setSubject(`${info.title} - Libro virtual de afiliados`);

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const page = pdf.addPage([PAGE_W, PAGE_H]);

  // Marco doble
  page.drawRectangle({ x: 18, y: 18, width: PAGE_W - 36, height: PAGE_H - 36, borderWidth: 2.4, borderColor: NAVY });
  page.drawRectangle({
    x: 24,
    y: 24,
    width: PAGE_W - 48,
    height: PAGE_H - 48,
    borderWidth: 0.8,
    borderColor: rgb(0.55, 0.62, 0.72),
  });

  /* ------------------------------- encabezado ------------------------------ */
  await drawShieldFull(pdf, page, 40, 716, 92);

  const headerX = 122;
  page.drawText("JUNTA DE ACCIÓN COMUNAL", { x: headerX, y: 792, size: 10, font: bold, color: GRAY });
  page.drawText(JUNTA.nombreLargo, { x: headerX, y: 771, size: 18, font: bold, color: NAVY });
  page.drawText(JUNTA.expedicion, { x: headerX, y: 754, size: 9.5, font: regular, color: GRAY });
  page.drawText(`LIBRO VIRTUAL DE AFILIADOS - Folio: ${affiliate.folio || "—"}`, { x: headerX, y: 738, size: 9, font: bold, color: GRAY });
  page.drawText(JUNTA.lema.charAt(0) + JUNTA.lema.slice(1).toLowerCase(), { x: headerX, y: 724, size: 8.5, font: regular, color: DARK });

  page.drawLine({
    start: { x: 44, y: 716 },
    end: { x: PAGE_W - 44, y: 716 },
    thickness: 1.6,
    color: NAVY,
  });
  page.drawLine({
    start: { x: 44, y: 713 },
    end: { x: PAGE_W - 44, y: 713 },
    thickness: 0.8,
    color: YELLOW,
  });

  /* --------------------------------- título -------------------------------- */
  const title = info.pdfTitle;
  const titleSize = 19;
  const titleWidth = bold.widthOfTextAtSize(title, titleSize);
  page.drawText(title, { x: (PAGE_W - titleWidth) / 2, y: 678, size: titleSize, font: bold, color: NAVY });
  page.drawRectangle({
    x: (PAGE_W - titleWidth) / 2,
    y: 672,
    width: titleWidth,
    height: 2.6,
    color: active ? GREEN : RED,
  });

  /* ------------------------------ introducción ----------------------------- */
  const intro =
    `La Junta de Acción Comunal ${JUNTA.nombreLargo}, con base en la información de su libro virtual de afiliados, CERTIFICA que:`;
  let cursorY = 646;
  for (const line of wrap(intro, regular, 10.5, PAGE_W - 110)) {
    page.drawText(line, { x: 55, y: cursorY, size: 10.5, font: regular, color: DARK, lineHeight: 14 });
    cursorY -= 14;
  }

  /* ------------------------------ nombre caja ------------------------------ */
  const nameSize = affiliate.nombreAfiliado.length > 65 ? 10 : affiliate.nombreAfiliado.length > 40 ? 13 : 16;
  const nameLines = wrap(affiliate.nombreAfiliado.toUpperCase(), bold, nameSize, PAGE_W - 110);
  const nameHeight = Math.max(46, nameLines.length * (nameSize + 3) + 14);
  const boxY = cursorY - nameHeight + 6;
  page.drawRectangle({ x: 44, y: boxY, width: PAGE_W - 88, height: nameHeight, color: LIGHT, borderColor: NAVY, borderWidth: 1 });
  const nameStartY = boxY + nameHeight / 2 + ((nameLines.length - 1) * (nameSize + 3)) / 2 - nameSize * 0.35;
  nameLines.forEach((line, index) => page.drawText(line, {
    x: (PAGE_W - bold.widthOfTextAtSize(line, nameSize)) / 2,
    y: nameStartY - index * (nameSize + 3), size: nameSize, font: bold, color: DARK,
  }));

  /* -------------------------------- datos ---------------------------------- */
  const rows: Array<Array<[string, string]>> = active ? [
    [
      ["No. IDENTIFICACIÓN", affiliate.numeroIdentificacion],
      ["LUGAR DE EXPEDICIÓN", affiliate.lugarExpedicion || "-"],
    ],
    [
      ["FECHA DE NACIMIENTO", formatDate(affiliate.fechaNacimiento) || "-"],
      ["EDAD DEL AFILIADO", edadAfiliado(affiliate.fechaNacimiento) || "-"],
    ],
    [
      ["FECHA DE AFILIACIÓN", formatDate(affiliate.fechaAfiliacion) || "-"],
      ["T. DE RESIDENCIA", tiempoDeResidencia(affiliate) || "-"],
    ],
    [
      ["FECHA DE RETIRO", formatDate(affiliate.fechaRetiro) || "-"],
      ["FECHA DE REINTEGRO", formatDate(affiliate.fechaReintegro) || "-"],
    ],
    [
      ["TELÉFONO", affiliate.telefono || "-"],
      ["DIRECCIÓN", affiliate.direccion || "-"],
    ],
  ] : [
    [["No. IDENTIFICACIÓN", affiliate.numeroIdentificacion], ["LUGAR DE EXPEDICIÓN", affiliate.lugarExpedicion || "—"]],
    [["FECHA DE AFILIACIÓN", formatDate(affiliate.fechaAfiliacion) || "No registrada"], ["FECHA DE RETIRO", formatDate(affiliate.fechaRetiro) || "No registrada"]],
    [["ESTADO ACTUAL", estado], ["ÚLTIMO REINTEGRO REGISTRADO", formatDate(affiliate.fechaReintegro) || "—"]],
  ];

  let gridY = boxY - 26;
  for (const row of rows) {
    const valueLines = row.map(([, value]) => wrap(value, bold, 10.5, (PAGE_W - 88) / 2 - 20));
    const rowHeight = Math.max(36, 28 + (Math.max(...valueLines.map(lines => lines.length)) - 1) * 12);
    row.forEach(([label], index) => {
      const x = 54 + index * ((PAGE_W - 88) / 2);
      page.drawText(label, { x, y: gridY, size: 8, font: bold, color: GRAY });
      valueLines[index].forEach((line, lineIndex) => page.drawText(line, { x, y: gridY - 13 - lineIndex * 12, size: 10.5, font: bold, color: DARK }));
      page.drawLine({
        start: { x: x - 2, y: gridY - rowHeight + 8 },
        end: { x: 44 + (index + 1) * ((PAGE_W - 88) / 2) - 8, y: gridY - rowHeight + 8 },
        thickness: 0.6, color: rgb(0.8, 0.83, 0.87),
      });
    });
    gridY -= rowHeight;
  }

  /* --------------------------- franja estilo Excel ------------------------- */
  const stripTop = gridY - 4;
  const columns = [
    { title: "ESTADO", width: 78, align: "center" as const },
    { title: "No. CONSECUTIVO", width: 82, align: "center" as const },
    { title: "No. REGISTRO", width: 74, align: "center" as const },
    { title: "No. FOLIO", width: 62, align: "center" as const },
    { title: "CÓDIGO DE VERIFICACIÓN", width: 167, align: "center" as const },
  ];
  const stripTotal = columns.reduce((sum, col) => sum + col.width, 0);
  let stripX = (PAGE_W - stripTotal) / 2;

  page.drawRectangle({ x: stripX, y: stripTop - 18, width: stripTotal, height: 18, color: rgb(0.82, 0.85, 0.88) });
  for (const col of columns) {
    page.drawText(col.title, {
      x: stripX + (col.width - bold.widthOfTextAtSize(col.title, 7.5)) / 2,
      y: stripTop - 13,
      size: 7.5,
      font: bold,
      color: DARK,
    });
    stripX += col.width;
  }

  const code = verificationCode(affiliate);
  stripX = (PAGE_W - stripTotal) / 2;
  const values: Array<{ text: string; color?: typeof WHITE }> = [
    { text: estado, color: estado === "ACTIVO" ? GREEN : RED },
    { text: String(affiliate.consecutivo ?? "-") },
    { text: String(affiliate.numeroRegistro ?? "-") },
    { text: affiliate.folio || "-" },
    { text: code },
  ];
  values.forEach((value, index) => {
    const col = columns[index];
    if (value.color) {
      page.drawRectangle({ x: stripX, y: stripTop - 34, width: col.width, height: 16, color: value.color });
    }
    page.drawText(value.text, {
      x: stripX + (col.width - bold.widthOfTextAtSize(value.text, 9)) / 2,
      y: stripTop - 30,
      size: 9,
      font: bold,
      color: value.color ? WHITE : DARK,
    });
    page.drawRectangle({
      x: stripX,
      y: stripTop - 34,
      width: col.width,
      height: 16,
      borderColor: rgb(0.6, 0.64, 0.7),
      borderWidth: 0.5,
    });
    stripX += col.width;
  });

  /* ------------------------------- concepto -------------------------------- */
  const longToday = formatLongDate(new Date().toISOString().slice(0, 10));
  const concept = active
    ? `La persona identificada anteriormente se encuentra ACTIVA en el libro virtual de afiliados de la ${JUNTA.nombreCorto}. Este certificado acredita el estado de afiliación que consta en la base de datos a la fecha de su expedición. Se expide a solicitud de la persona interesada para los fines pertinentes.`
    : `La persona identificada anteriormente estuvo registrada en el libro de afiliados de la ${JUNTA.nombreCorto}${affiliate.fechaAfiliacion ? ` desde el ${formatLongDate(affiliate.fechaAfiliacion)}` : ""}. ${affiliate.fechaRetiro ? `Su retiro quedó registrado con fecha ${formatLongDate(affiliate.fechaRetiro)}.` : "El libro registra el retiro sin una fecha consignada."} A la fecha de expedición de esta carta figura en estado ${estado} y NO mantiene una afiliación activa a la junta. Esta carta acredita la desafiliación registrada, no una afiliación vigente. Se expide a solicitud de la persona interesada para los fines pertinentes.`;
  let conceptY = stripTop - 58;
  for (const line of wrap(concept, regular, 10, PAGE_W - 110)) {
    page.drawText(line, { x: 55, y: conceptY, size: 10, font: regular, color: DARK });
    conceptY -= 13;
  }
  // No publicar observaciones internas del libro en las cartas de consulta pública.

  /* ------------------------------ firmas ----------------------------------- */
  const signatureY = 150;
  const drawSignature = (x: number, label: string, sublabel: string) => {
    page.drawLine({ start: { x, y: signatureY }, end: { x: x + 200, y: signatureY }, thickness: 1, color: DARK });
    page.drawText(label, { x, y: signatureY - 14, size: 10, font: bold, color: DARK });
    page.drawText(sublabel, { x, y: signatureY - 26, size: 8.5, font: regular, color: GRAY });
  };
  drawSignature(60, JUNTA.firmanteUno, `Junta de Acción Comunal ${JUNTA.nombreCorto}`);
  drawSignature(330, JUNTA.firmanteDos, `Junta de Acción Comunal ${JUNTA.nombreCorto}`);

  page.drawLine({
    start: { x: 44, y: 108 },
    end: { x: PAGE_W - 44, y: 108 },
    thickness: 0.8,
    color: rgb(0.8, 0.83, 0.87),
  });

  const footerLines = [
    `Expedido en ${JUNTA.expedicion}, el ${longToday}.`,
    `Código de verificación: ${code} - ${info.title}.`,
    `Documento generado por la plataforma de la ${JUNTA.nombreCorto}.`,
    "Verifique el código en el portal. Si el trámite requiere firma, solicite validación a la Junta Directiva.",
  ];
  footerLines.forEach((line, index) => page.drawText(line, { x: 44, y: 94 - index * 12, size: 7.8, font: regular, color: GRAY }));

  return pdf.save();
}

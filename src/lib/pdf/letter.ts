import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { JUNTA } from "@/lib/junta";
import type { Affiliate } from "@/db/schema";
import { edadAfiliado, formatDate, formatLongDate, normalizeEstado, tiempoDeResidencia, yearsAndMonths } from "@/lib/affiliates";
import { certificateInfo } from "@/lib/certificate-kind";
import { verificationCode } from "@/lib/verification";

const DARK = rgb(0.11, 0.13, 0.16);
const GRAY = rgb(0.42, 0.45, 0.5);
const GREEN = rgb(0.05, 0.49, 0.27);
const RED = rgb(0.78, 0.09, 0.09);
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 56;
const CONTENT_W = PAGE_W - MARGIN * 2;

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

/** Fecha larga con día de la semana, como en el modelo: "jueves, 17 de diciembre de 2026". */
export function longDateWithWeekday(iso: string): string {
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  const weekday = JUNTA.diasSemana[date.getDay()];
  return `${weekday}, ${formatLongDate(iso)}`;
}

/**
 * Cartas con el membrete institucional usado por la junta:
 * constancia de afiliación (activo) y constancia de desafiliación (retirado).
 */
export async function buildLetterPdf(affiliate: Affiliate): Promise<Uint8Array> {
  const estado = normalizeEstado(affiliate.estado);
  const active = estado === "ACTIVO";
  const info = certificateInfo(estado);

  const pdf = await PDFDocument.create();
  pdf.setTitle(`${info.title} - ${affiliate.nombreAfiliado}`);
  pdf.setAuthor(JUNTA.nombreLargo);
  pdf.setSubject(`${info.title} - ${JUNTA.nombreLargo}`);
  pdf.setKeywords([info.kind, "acción comunal", JUNTA.nombreCorto]);

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const boldItalic = await pdf.embedFont(StandardFonts.HelveticaBoldOblique);
  const page = pdf.addPage([PAGE_W, PAGE_H]);

  /* ----------------------------- membrete ------------------------------ */
  const shieldHeight = 92;
  const shieldWidth = (shieldHeight * 740) / 1010;
  const shieldBytes = await readFile(path.join(process.cwd(), "public", "images", "escudo-accion-comunal.png"));
  page.drawImage(await pdf.embedPng(shieldBytes), { x: (PAGE_W - shieldWidth) / 2, y: PAGE_H - 40 - shieldHeight, width: shieldWidth, height: shieldHeight });

  let y = PAGE_H - 40 - shieldHeight - 22;
  JUNTA.cartaEncabezado.forEach((line, index) => {
    const size = 9.5;
    const width = bold.widthOfTextAtSize(line, size);
    const x = (PAGE_W - width) / 2;
    page.drawText(line, { x, y, size, font: bold, color: DARK });
    // Subrayado del membrete, como en el modelo.
    page.drawLine({ start: { x, y: y - 2 }, end: { x: x + width, y: y - 2 }, thickness: 0.5, color: GRAY });
    y -= 13 + (index === 0 ? 1 : 0);
  });

  y -= 26;

  /* --------------------------- acta de presentación -------------------- */
  const intro = `EL SUSCRITO ${JUNTA.cartaFirmaUno.cargo.includes("PRESIDENTE") ? "PRESIDENTE" : JUNTA.cartaFirmaUno.cargo} DE LA ${JUNTA.nombreLargo},`;
  const introSize = 10.5;
  const introWidth = boldItalic.widthOfTextAtSize(intro, introSize);
  page.drawText(intro, { x: (PAGE_W - introWidth) / 2, y, size: introSize, font: boldItalic, color: DARK });
  page.drawLine({ start: { x: (PAGE_W - introWidth) / 2, y: y - 2.5 }, end: { x: (PAGE_W + introWidth) / 2, y: y - 2.5 }, thickness: 0.7, color: DARK });
  y -= 34;

  const statement = active ? "HACE CONSTANCIA DE AFILIACIÓN:" : "HACE CONSTANCIA DE DESAFILIACIÓN:";
  page.drawText(statement, { x: (PAGE_W - bold.widthOfTextAtSize(statement, 11.5)) / 2, y, size: 11.5, font: bold, color: active ? GREEN : RED });
  y -= 34;

  /* ------------------------------ cuerpo ------------------------------- */
  const nombre = affiliate.nombreAfiliado.toUpperCase();
  const registro = String(affiliate.numeroRegistro ?? affiliate.consecutivo ?? "—");
  const lugar = affiliate.lugarExpedicion || JUNTA.expedicion;
  const permanencia = active ? "se encuentra registrado" : "estuvo registrado";
  const sinRegistro = "NO REGISTRADO";
  const vigenciaEstado = active
    ? `Estado Actual ${estado}`
    : `Estado Actual ${estado}. A la fecha de esta constancia NO se encuentra afiliado a la junta`;

  const bodyLines = [
    { label: "El (a) señor (a) ", value: nombre, tail: " identificado con numero de registro " },
    { label: "", value: registro, tail: ` expedido en ${lugar}` },
    { label: "", value: permanencia, tail: " en este sector del municipio desde hace aproximadamente " },
    { label: "", value: tiempoDeResidencia(affiliate) || sinRegistro, tail: " en el barrio mencionado, ubicado en la vereda Puerto Serviez, jurisdicción del" },
    { label: "", value: "municipio de Puerto Boyacá", tail: `, departamento de Boyacá, inserto en el libro, en el Registro N° ` },
    { label: "", value: registro, tail: ` y en el FOLIO ` },
    { label: "", value: affiliate.folio || sinRegistro, tail: `. ${vigenciaEstado}` },
    { label: "", value: edadAfiliado(affiliate.fechaNacimiento) || sinRegistro, tail: ` con Fecha de Afiliación ` },
    { label: "", value: formatDate(affiliate.fechaAfiliacion) || sinRegistro, tail: active ? "" : ` y Fecha de Retiro ` },
    ...(active ? [] : [{ label: "", value: formatDate(affiliate.fechaRetiro) || sinRegistro, tail: "" }]),
  ];

  const size = 10;
  for (const part of bodyLines) {
    let x = MARGIN;
    if (part.label) {
      page.drawText(part.label, { x, y, size, font: regular, color: DARK });
      x += regular.widthOfTextAtSize(part.label, size);
    }
    if (part.value) {
      // El nombre propio y los datos se resaltan en negrita.
      const lines = wrap(part.value, bold, size, CONTENT_W - (x - MARGIN));
      lines.forEach((line, index) => {
        page.drawText(line, { x, y: y - index * 13, size, font: bold, color: DARK });
      });
      x += bold.widthOfTextAtSize(lines.at(-1) ?? "", size);
      y -= (lines.length - 1) * 13;
    }
    if (part.tail) {
      const lines = wrap(part.tail, regular, size, CONTENT_W - (x - MARGIN));
      lines.forEach((line, index) => {
        page.drawText(line, { x, y: y - index * 13, size, font: regular, color: DARK });
      });
      y -= lines.length * 13;
    } else {
      y -= 13;
    }
  }

  y -= 14;

  /* --------------------------- vigencia y fecha ------------------------ */
  const vigencia = "La presente certificación se expide a solicitud verbal del(a) interesado(a), para tramites de";
  const vigencia2 = "carácter laboral y su vigencia es de SEIS (6) MESES a partir de su fecha de expedición.";
  [vigencia, vigencia2].forEach((line, index) => page.drawText(line, { x: MARGIN, y: y - index * 13, size: 9.5, font: regular, color: DARK }));
  y -= 34;

  const today = new Date().toISOString().slice(0, 10);
  const fechaLine = "En constancia se expide y firma en Puerto Serviez, en la presente fecha";
  page.drawText(fechaLine, { x: MARGIN, y, size: 9.5, font: regular, color: DARK });
  const fechaX = MARGIN + regular.widthOfTextAtSize(fechaLine, 9.5) + 12;
  page.drawText(longDateWithWeekday(today), { x: fechaX, y, size: 9.5, font: bold, color: DARK });
  y -= 46;

  page.drawText("Cordialmente,", { x: MARGIN, y, size: 10, font: regular, color: DARK });
  y -= 52;

  /* ------------------------------- firmas ------------------------------ */
  const signatures = [
    { ...JUNTA.cartaFirmaUno, cargo: JUNTA.cartaFirmaUno.cargo },
    { ...JUNTA.cartaFirmaDos, cargo: JUNTA.cartaFirmaDos.cargo },
  ];
  signatures.forEach((signature, index) => {
    const x = MARGIN + index * (CONTENT_W / 2);
    const lineY = y;
    page.drawLine({ start: { x, y: lineY }, end: { x: x + Math.min(CONTENT_W / 2 - 24, bold.widthOfTextAtSize(signature.nombre, 10) + 16), y: lineY }, thickness: 0.8, color: DARK });
    page.drawText(signature.nombre, { x, y: lineY - 14, size: 10, font: boldItalic, color: DARK });
    page.drawText(signature.cedula, { x, y: lineY - 27, size: 9.5, font: boldItalic, color: DARK });
    page.drawText(signature.cargo, { x, y: lineY - 40, size: 9.5, font: boldItalic, color: DARK });
  });

  /* --------------------- código de verificación (pie) ------------------- */
  const code = verificationCode(affiliate);
  const footer = [
    `Código de verificación: ${code} · ${certificateInfo(estado).title}.`,
    `Verifique este documento con la cédula ${affiliate.numeroIdentificacion} en el portal de la junta.`,
    `Documento generado por la plataforma virtual de afiliados de la ${JUNTA.nombreCorto}.`,
    `Vigencia de la certificación: seis (6) meses a partir de la fecha de expedición.`,
  ];
  footer.forEach((line, index) => page.drawText(line, { x: MARGIN, y: 56 - index * 11, size: 7.5, font: regular, color: GRAY }));
  page.drawLine({ start: { x: MARGIN, y: 92 }, end: { x: PAGE_W - MARGIN, y: 92 }, thickness: 0.6, color: rgb(0.85, 0.87, 0.9) });

  return pdf.save();
}

/** Conserva el cálculo de antigüedad para otros formatos del sistema. */
export function antiguedadReferencia(affiliate: Affiliate): string {
  return yearsAndMonths(affiliate.fechaAfiliacion, affiliate.estado === "ACTIVO" ? undefined : affiliate.fechaRetiro);
}

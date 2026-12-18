import { test } from "node:test";
import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import type { Affiliate } from "../src/db/schema";
import { JUNTA } from "../src/lib/junta";
import { buildLetterPdf, longDateWithWeekday } from "../src/lib/pdf/letter";
import { verificationCode } from "../src/lib/verification";

const activo: Affiliate = {
  id: 999902,
  numeroIdentificacion: "999000222",
  nombreAfiliado: "PERSONA DE PRUEBA ACTIVA",
  fechaAfiliacion: "2020-01-02",
  estado: "ACTIVO",
  lugarExpedicion: "PUERTO BOYACA",
  fechaNacimiento: "1985-04-10",
  tiempoResidencia: "6 AÑOS 11 MESES",
  fechaRetiro: null,
  fechaReintegro: null,
  consecutivo: 12,
  numeroRegistro: 12,
  folio: "12 V-1",
  observacion: "OBSERVACION SOLO ADMIN",
  telefono: "3995550000",
  direccion: "DIRECCION INTERNA",
  createdAt: new Date("2020-01-02T12:00:00Z"),
  updatedAt: new Date("2026-12-17T12:00:00Z"),
};

function pdfText(bytes: Uint8Array): string {
  const raw = Buffer.from(bytes).toString("latin1");
  const texts: string[] = [];
  for (const stream of raw.matchAll(/stream\r?\n([\s\S]*?)endstream/g)) {
    try {
      const decoded = inflateSync(Buffer.from(stream[1], "latin1")).toString("latin1");
      for (const match of decoded.matchAll(/<([A-Fa-f0-9]+)>\s*Tj/g)) texts.push(Buffer.from(match[1], "hex").toString("latin1"));
    } catch { /* Streams no textuales. */ }
  }
  return texts.join(" ").replace(/\s+/g, " ");
}

const today = new Date().toISOString().slice(0, 10);

test("la fecha larga incluye el día de la semana como en el modelo", () => {
  assert.equal(longDateWithWeekday("2026-12-17"), "jueves, 17 de diciembre de 2026");
  assert.match(longDateWithWeekday(today), /^(lunes|martes|miércoles|jueves|viernes|sábado|domingo), /);
});

test("la constancia de afiliación sigue el membrete institucional", async () => {
  const bytes = await buildLetterPdf(activo);
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 1);
  assert.equal(pdf.getTitle(), "Certificado de afiliación - PERSONA DE PRUEBA ACTIVA");
  const text = pdfText(bytes);
  JUNTA.cartaEncabezado.forEach(line => assert(text.includes(line), "Falta encabezado: " + line));
  assert(text.includes("EL SUSCRITO PRESIDENTE DE LA " + JUNTA.nombreLargo + ","));
  assert(text.includes("HACE CONSTANCIA DE AFILIACIÓN:"));
  assert(text.includes("El (a) señor (a) PERSONA DE PRUEBA ACTIVA identificado con numero de registro"));
  assert(text.includes("12 expedido en PUERTO BOYACA"));
  assert(text.includes("se encuentra registrado en este sector del municipio desde hace aproximadamente 6 AÑOS 11 MESES"));
  assert(text.includes("vereda Puerto Serviez, jurisdicción del municipio de Puerto Boyacá"));
  assert(text.includes("en el Registro N° 12 y en el FOLIO 12 V-1"));
  assert(text.includes("Estado Actual ACTIVO"));
  assert(text.includes("con Fecha de Afiliación 02/01/2020"));
  assert(text.includes("su vigencia es de SEIS (6) MESES a partir de su fecha de expedición"));
  assert(text.includes("En constancia se expide y firma en Puerto Serviez, en la presente fecha"));
  assert(text.includes("Cordialmente,"));
  assert(text.includes(JUNTA.cartaFirmaUno.nombre) && text.includes(JUNTA.cartaFirmaUno.cargo));
  assert(text.includes(JUNTA.cartaFirmaDos.nombre) && text.includes(JUNTA.cartaFirmaDos.cargo));
  assert(text.includes(verificationCode(activo)));
});

test("la constancia de desafiliación informa el retiro y la falta de afiliación vigente", async () => {
  const bytes = await buildLetterPdf({ ...activo, estado: "DESAFILIADO", fechaRetiro: "2024-03-10" });
  const text = pdfText(bytes);
  assert(text.includes("HACE CONSTANCIA DE DESAFILIACIÓN:"));
  assert(text.includes("estuvo registrado en este sector del municipio"));
  assert(text.includes("Fecha de Retiro 10/03/2024"));
  assert(text.includes("NO se encuentra afiliado a la junta"));
  assert(!text.includes("HACE CONSTANCIA DE AFILIACIÓN:"));
});

test("la carta usa el escudo oficial y no expone datos internos", async () => {
  const bytes = await buildLetterPdf({ ...activo, estado: "DESAFILIADO", fechaRetiro: "2024-03-10" });
  const pdf = await PDFDocument.load(bytes);
  const bytesText = Buffer.from(bytes).toString("latin1");
  assert(/\/Subtype\s*\/Image/.test(bytesText), "La carta debe incluir la imagen del escudo");
  const text = pdfText(bytes);
  assert(!text.includes(activo.observacion));
  assert(!text.includes(activo.telefono));
  assert(!text.includes(activo.direccion));
});

test("sin fechas registradas no se inventan datos", async () => {
  const text = pdfText(await buildLetterPdf({ ...activo, tiempoResidencia: "", fechaAfiliacion: null }));
  assert(text.includes("desde hace aproximadamente NO REGISTRADO"));
  assert(text.includes("con Fecha de Afiliación NO REGISTRADO"));
  const withoutDates: Affiliate = { ...activo, tiempoResidencia: "", fechaAfiliacion: null };
  assert(text.includes(verificationCode(withoutDates)));
});

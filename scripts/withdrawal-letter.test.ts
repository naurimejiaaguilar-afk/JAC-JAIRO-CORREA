import { test } from "node:test";
import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import type { Affiliate } from "../src/db/schema";
import { certificateInfo, isCertificateKind } from "../src/lib/certificate-kind";
import { verificationCode } from "../src/lib/verification";
import { buildCertificatePdf } from "../src/lib/pdf/certificate";

const fixture: Affiliate = {
  id: 999901,
  numeroIdentificacion: "999000111",
  nombreAfiliado: "PERSONA DE PRUEBA CARTA",
  fechaAfiliacion: "2020-01-02",
  estado: "DESAFILIADO",
  lugarExpedicion: "PUERTO BOYACA",
  fechaNacimiento: "1980-02-03",
  tiempoResidencia: "",
  fechaRetiro: "2026-01-03",
  fechaReintegro: null,
  consecutivo: 9,
  numeroRegistro: 9,
  folio: "3 V-1",
  observacion: "OBSERVACION SOLO ADMIN",
  telefono: "3995550000",
  direccion: "DIRECCION INTERNA DE PRUEBA",
  createdAt: new Date("2020-01-02T12:00:00Z"),
  updatedAt: new Date("2026-01-03T12:00:00Z"),
};

/** pdf-lib escribe los textos Helvetica como hex en streams Flate. */
function pdfText(bytes: Uint8Array): string {
  const raw = Buffer.from(bytes).toString("latin1");
  const texts: string[] = [];
  for (const stream of raw.matchAll(/stream\r?\n([\s\S]*?)endstream/g)) {
    try {
      const decoded = inflateSync(Buffer.from(stream[1], "latin1")).toString("latin1");
      for (const match of decoded.matchAll(/<([A-Fa-f0-9]+)>\s*Tj/g)) texts.push(Buffer.from(match[1], "hex").toString("latin1"));
    } catch { /* Imágenes y streams no textuales. */ }
  }
  return texts.join(" ").replace(/\s+/g, " ");
}

test("la clasificación distingue certificado activo y carta inactiva", () => {
  assert.equal(certificateInfo("ACTIVO").kind, "afiliacion");
  assert.equal(certificateInfo("DESAFILIADO").kind, "desafiliacion");
  assert.equal(certificateInfo("RETIRADO").kind, "desafiliacion");
  assert.equal(certificateInfo("DESAFILIADO").filenamePrefix, "carta-desafiliacion");
  assert(isCertificateKind("desafiliacion"));
  assert(!isCertificateKind("otro"));
});

test("la carta es un PDF válido con título, persona y fecha de retiro", async () => {
  const bytes = await buildCertificatePdf(fixture);
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 1);
  assert.equal(pdf.getTitle(), "Carta de desafiliación - PERSONA DE PRUEBA CARTA");
  const text = pdfText(bytes);
  assert(text.includes("CARTA DE DESAFILIACIÓN"));
  assert(text.includes(fixture.nombreAfiliado));
  assert(text.includes(fixture.numeroIdentificacion));
  assert(text.includes("FECHA DE RETIRO"));
  assert(text.includes("03/01/2026"));
  assert(text.includes("3 de enero de 2026"));
  assert(text.includes("NO mantiene una afiliación activa"));
  assert(text.includes(verificationCode(fixture)));
});

test("la carta no publica observaciones, dirección ni teléfono internos", async () => {
  const text = pdfText(await buildCertificatePdf(fixture));
  assert(!text.includes(fixture.observacion));
  assert(!text.includes(fixture.telefono));
  assert(!text.includes(fixture.direccion));
});

test("si no está consignada la fecha del retiro, no se inventa una fecha", async () => {
  const text = pdfText(await buildCertificatePdf({ ...fixture, fechaRetiro: null }));
  assert(text.includes("No registrada"));
  assert(text.includes("sin una fecha consignada"));
});

test("los retirados reciben una carta con su estado real", async () => {
  const text = pdfText(await buildCertificatePdf({ ...fixture, estado: "RETIRADO" }));
  assert(text.includes("CARTA DE DESAFILIACIÓN"));
  assert(text.includes("RETIRADO"));
});

test("un reintegrado recibe certificado de afiliación, no carta de desafiliación", async () => {
  const bytes = await buildCertificatePdf({ ...fixture, estado: "ACTIVO", fechaReintegro: "2026-02-04" });
  const pdf = await PDFDocument.load(bytes);
  const text = pdfText(bytes);
  assert.equal(pdf.getTitle(), "Certificado de afiliación - PERSONA DE PRUEBA CARTA");
  assert(text.includes("CERTIFICADO DE AFILIACIÓN"));
  assert(!text.includes("CARTA DE DESAFILIACIÓN"));
  assert(text.includes("se encuentra ACTIVA"));
  assert(!text.includes("al día"));
});

test("el código identifica el estado y el movimiento sin cambiar por datos de contacto", () => {
  const withdrawal = verificationCode(fixture);
  const active = verificationCode({ ...fixture, estado: "ACTIVO", fechaReintegro: "2026-02-04" });
  const laterWithdrawal = verificationCode({ ...fixture, fechaRetiro: "2026-03-05" });
  assert.notEqual(withdrawal, active);
  assert.notEqual(withdrawal, laterWithdrawal);
  const contactChanged: Affiliate = { ...fixture, telefono: "3000000000" };
  assert.equal(withdrawal, verificationCode(contactChanged));
});

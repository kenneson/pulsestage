// Converte o PDF da apresentação em imagens, no navegador do speaker.
// O PDF nunca é enviado: só as imagens dos slides vão para o Storage, e o texto de cada página
// (guardado na sessão, lido pela IA só quando o speaker pede a versão desenhada).
// Módulo só de cliente; o pdf.js é carregado sob demanda para não pesar no resto do painel.

import { MAX_SLIDES, SLIDE_RENDER_WIDTH, type SlideFormat } from "@/lib/domain/deck";
import { messageKey } from "@/lib/domain/message-key";
import { cleanPageText } from "@/lib/domain/slide-design";

const MAX_PDF_MB = 80;
export const MAX_PDF_BYTES = MAX_PDF_MB * 1024 * 1024;

/** A mensagem é uma chave de tradução completa ("session.slides.errors.notPdf"); quem mostra traduz. */
export class PdfConversionError extends Error {}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** WebP quando o navegador codifica; senão JPEG (Safari antigo devolve PNG ao pedir WebP). */
async function encode(canvas: HTMLCanvasElement, preferred: SlideFormat): Promise<{ blob: Blob; format: SlideFormat }> {
  if (preferred === "webp") {
    const webp = await toBlob(canvas, "image/webp", 0.85);
    if (webp?.type === "image/webp") return { blob: webp, format: "webp" };
  }
  const jpeg = await toBlob(canvas, "image/jpeg", 0.88);
  if (!jpeg) throw new PdfConversionError("session.slides.errors.encodeFailed");
  return { blob: jpeg, format: "jpeg" };
}

type PdfPage = { getTextContent(): Promise<{ items: unknown[] }> };

/** Texto da página em ordem de leitura; quebra de linha onde o PDF marca fim de linha. Sem texto, "". */
async function pageText(page: PdfPage): Promise<string> {
  try {
    const content = await page.getTextContent();
    let out = "";
    for (const item of content.items) {
      if (typeof item !== "object" || item === null || !("str" in item) || typeof item.str !== "string") continue;
      out += item.str;
      out += "hasEOL" in item && item.hasEOL ? "\n" : item.str.endsWith(" ") ? "" : " ";
    }
    return cleanPageText(out);
  } catch {
    return "";
  }
}

export async function convertPdf(
  file: File,
  onProgress: (done: number, total: number) => void,
): Promise<{ slides: Blob[]; format: SlideFormat; texts: string[] }> {
  if (file.type && file.type !== "application/pdf") throw new PdfConversionError("session.slides.errors.notPdf");
  if (file.size > MAX_PDF_BYTES) throw new PdfConversionError(messageKey("session.slides.errors.tooLarge", { max: MAX_PDF_MB }));

  // Build "legacy": inclui polyfills para Safari e Chrome mais antigos, comuns em notebooks de palco.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerPort ??= new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), {
    type: "module",
  });

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc: Awaited<typeof task.promise>;
  try {
    doc = await task.promise;
  } catch {
    void task.destroy();
    throw new PdfConversionError("session.slides.errors.openFailed");
  }

  try {
    const total = doc.numPages;
    if (total > MAX_SLIDES) throw new PdfConversionError(messageKey("session.slides.errors.tooManyPages", { total, max: MAX_SLIDES }));

    const canvas = document.createElement("canvas");
    const slides: Blob[] = [];
    const texts: string[] = [];
    let format: SlideFormat = "webp";
    onProgress(0, total);

    for (let pageNumber = 1; pageNumber <= total; pageNumber++) {
      const page = await doc.getPage(pageNumber);
      const base = page.getViewport({ scale: 1 });
      // O lado maior vira 1920 px: nítido no projetor e leve para a rede do evento.
      const viewport = page.getViewport({ scale: SLIDE_RENDER_WIDTH / Math.max(base.width, base.height) });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;
      texts.push(await pageText(page));
      page.cleanup();

      // O formato do primeiro slide vale para todos (o caminho no Storage depende dele).
      const encoded = await encode(canvas, format);
      if (pageNumber > 1 && encoded.format !== format) {
        throw new PdfConversionError("session.slides.errors.encodeFailed");
      }
      format = encoded.format;
      slides.push(encoded.blob);
      onProgress(pageNumber, total);
    }
    return { slides, format, texts };
  } finally {
    void task.destroy();
  }
}

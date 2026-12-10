import type Tesseract from "tesseract.js";

/**
 * Reads the text off a GCash or Maya confirmation screenshot on the phone that
 * holds it, so the player never retypes the reference number and the venue can
 * check that the upload is really a receipt.
 *
 * The OCR engine is downloaded the first time a screenshot is picked and then
 * reused for the rest of the session. Nothing leaves the device except the text,
 * which travels with the receipt so the server can validate it.
 */

/** Below this many characters the first pass is treated as a failed read. */
const MIN_READABLE_CHARS = 24;

/** Screenshots are already sharp; anything larger only slows the engine down. */
const MAX_EDGE = 1600;

/** Tesseract is happiest around 30+ pixels of cap height. */
const MIN_EDGE = 900;

export interface ReadReceiptOptions {
  /** Called with 0–1 while the engine reads the image. */
  onProgress?: (progress: number) => void;
}

let engine: Promise<Tesseract.Worker> | null = null;
let listener: ((progress: number) => void) | null = null;

/** Name the engine instance so the helper below can share one across uploads. */
function engineWorker(): Promise<Tesseract.Worker> {
  engine ??= import("tesseract.js").then(({ createWorker }) =>
    createWorker("eng", undefined, {
      logger: (message) => {
        if (message.status === "recognizing text") {
          listener?.(message.progress ?? 0);
        }
      },
    }),
  );

  return engine;
}

/**
 * Read a receipt screenshot and return the text on it, empty when nothing could
 * be read. Throws only when the OCR engine itself cannot start (offline first
 * use, or a browser that blocks workers), so the caller can explain that.
 */
export async function readReceipt(dataUrl: string, options: ReadReceiptOptions = {}): Promise<string> {
  const ocr = await engineWorker();
  const { onProgress } = options;
  listener = onProgress ?? null;

  try {
    const first = clean((await ocr.recognize(await toOcrImage(dataUrl))).data.text);

    if (visibleLength(first) >= MIN_READABLE_CHARS) {
      onProgress?.(1);
      return first;
    }

    // Maya's dark theme puts light text on a dark card; inverting usually saves it.
    const second = clean((await ocr.recognize(await toOcrImage(dataUrl, true))).data.text);
    onProgress?.(1);

    return visibleLength(second) > visibleLength(first) ? second : first;
  } finally {
    listener = null;
  }
}

/**
 * Normalise text the way the server does: uppercase, no accents, single spaces.
 */
export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u00a0\u2013\u2014\u2212]/g, (character) => (character === "\u00a0" ? " " : "-"))
    .toUpperCase()
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .trim();
}

/**
 * The reference number printed on the receipt, mirroring the server's reader.
 * Returns null when the receipt shows nothing that looks like a reference.
 */
export function extractReference(text: string): string | null {
  const normalized = normalize(text);

  const patterns = [
    // Maya prints the reference in groups: 1234 5678 9012 3456.
    /\bREF(?:ERENCE)?\s*(?:NO\.?|NUMBER|#)?\s*:?\s*(\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4})/,
    // "Ref No. 1234567890123", "Reference Number: ABC123456".
    /\bREF(?:ERENCE)?\s*(?:NO\.?|NUMBER|#)?\s*:?\s*([A-Z0-9][A-Z0-9-]{5,29})\b/,
    // The 13-digit GCash confirmation number on its own line.
    /\b(\d{13})\b/,
    // The same Maya grouping when the label is missing.
    /\b(\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4})\b/,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(normalized);

    if (match?.[1]) {
      const candidate = match[1].replace(/[^A-Z0-9-]/g, "");

      if (candidate.length >= 6) {
        return candidate;
      }
    }
  }

  return null;
}

/** Collapse the blank lines Tesseract leaves between words and blocks. */
function clean(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line) => line !== "")
    .join("\n")
    .trim();
}

function visibleLength(text: string): number {
  return text.replace(/\s/g, "").length;
}

/**
 * Scale the screenshot to an OCR-friendly size and flatten it to greyscale, so
 * coloured wallet chrome does not drown the small print. Falls back to the
 * original bytes when the browser cannot decode or draw it.
 */
async function toOcrImage(dataUrl: string, invert = false): Promise<string> {
  try {
    const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
    const scale = Math.min(MAX_EDGE / Math.max(bitmap.width, bitmap.height), 1);
    const grow = Math.min(MIN_EDGE / Math.min(bitmap.width, bitmap.height), 2);
    const factor = scale < 1 ? scale : Math.max(grow, 1);
    const canvas = document.createElement("canvas");

    canvas.width = Math.round(bitmap.width * factor);
    canvas.height = Math.round(bitmap.height * factor);

    const context = canvas.getContext("2d");

    if (!context) {
      return dataUrl;
    }

    context.filter = invert ? "grayscale(1) invert(1) contrast(1.15)" : "grayscale(1) contrast(1.15)";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return dataUrl;
  }
}

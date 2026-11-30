// Import the library file directly (the package's index.js runs a debug test on import)
import pdfParse from "pdf-parse/lib/pdf-parse.js";

const PDF_TIMEOUT_MS = 180000; // give up on a PDF that takes more than 3 minutes to read (400+ pages is fine)

export async function extractPdfText(buffer) {
  let timer;
  try {
    const data = await Promise.race([
      pdfParse(buffer),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("PDF took too long to read")), PDF_TIMEOUT_MS);
      }),
    ]);
    return cleanText(data.text);
  } catch (e) {
    console.error("PDF read failed:", e?.message || e);
    const err = new Error(
      "Could not read this PDF. It may be password-protected, damaged or a scanned image. Try another PDF or paste the text."
    );
    err.status = 400;
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function cleanText(text = "") {
  return text
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

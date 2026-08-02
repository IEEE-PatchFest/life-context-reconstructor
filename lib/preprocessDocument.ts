// documentPreprocessor.ts

import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = pdfWorker;

export interface ParsedDocument {
  filename: string;
  mimeType: string;
  originalType: "pdf" | "txt" | "md" | "json" | "unknown";
  text: string;
}

export async function preprocessDocument(
  file: File
): Promise<ParsedDocument> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "";

  switch (ext) {
    case "pdf":
      return parsePDF(file);

    case "txt":
      return parseTXT(file);

    case "md":
      return parseMarkdown(file);

    case "json":
      return parseJSON(file);

    default:
      throw new Error(`Unsupported document type: ${ext}`);
  }
}

async function parseTXT(file: File): Promise<ParsedDocument> {
  const text = await file.text();

  return {
    filename: file.name,
    mimeType: file.type || "text/plain",
    originalType: "txt",
    text,
  };
}

async function parseMarkdown(file: File): Promise<ParsedDocument> {
  const text = await file.text();

  return {
    filename: file.name,
    mimeType: file.type || "text/markdown",
    originalType: "md",
    text,
  };
}

async function parseJSON(file: File): Promise<ParsedDocument> {
  const raw = await file.text();

  let formatted = raw;

  try {
    const obj = JSON.parse(raw);
    formatted = JSON.stringify(obj, null, 2);
  } catch {
    // Invalid JSON → return raw text
  }

  return {
    filename: file.name,
    mimeType: file.type || "application/json",
    originalType: "json",
    text: formatted,
  };
}

async function parsePDF(file: File): Promise<ParsedDocument> {
  const buffer = await file.arrayBuffer();

  const pdf = await getDocument({
    data: buffer,
    useSystemFonts: true,
  }).promise;

  let fullText = "";

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);

    const content = await page.getTextContent();

    const pageText = content.items
      .map((item: any) => item.str)
      .join(" ");

    fullText += pageText + "\n\n";
  }

  return {
    filename: file.name,
    mimeType: file.type || "application/pdf",
    originalType: "pdf",
    text: fullText.trim(),
  };
}

/**
 * Convenience helper for batches.
 */
export async function preprocessDocuments(
  files: File[]
): Promise<ParsedDocument[]> {
  const results: ParsedDocument[] = [];

  for (const file of files) {
    try {
      results.push(await preprocessDocument(file));
    } catch (err) {
      console.warn(`Skipping ${file.name}:`, err);
    }
  }

  return results;
}
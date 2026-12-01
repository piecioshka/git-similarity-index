import debug from "debug";
import { Bytes, getSimilarityIndexForBytes } from "./getSimilarityIndex";

const logger = debug("git-similarity-index:text");

const LF = 10;
const CR = 13;

/**
 * Split bytes into lines, each line with its LF at the end. Accepts a
 * `number[]`, a `Uint8Array` or a `Buffer`.
 */
export function getLinesBytes(bytes: Bytes): number[][] {
  const lines: number[][] = [[]];
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    lines[lines.length - 1].push(byte);
    if (byte === LF) lines.push([]);
  }
  return lines;
}

/**
 * Convert CRLF and lone CR line endings to LF, so the same text saved
 * with different line endings is treated as identical.
 */
export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, "\n");
}

/**
 * The same as `Buffer.from(normalizeLineEndings(text))`, but on bytes:
 * CRLF and lone CR become LF. Returns the input when there is no CR.
 */
export function normalizeLineEndingsInBytes(bytes: Uint8Array): Uint8Array {
  if (bytes.indexOf(CR) === -1) return bytes;
  const result = new Uint8Array(bytes.length);
  let size = 0;
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    if (byte !== CR) {
      result[size++] = byte;
    } else if (bytes[i + 1] !== LF) {
      result[size++] = LF;
    }
  }
  return result.subarray(0, size);
}

export function getSimilarityIndexForText(
  content1: string,
  content2: string
): number {
  logger("Calculating similarity index for text", {
    length1: content1.length,
    length2: content2.length,
  });
  return getSimilarityIndexForBytes(
    Buffer.from(normalizeLineEndings(content1)),
    Buffer.from(normalizeLineEndings(content2))
  );
}

import { isUtf8 } from "buffer";
import * as fs from "fs/promises";
import { execFile } from "child_process";
import debug from "debug";
import { getSimilarityIndexForBytes } from "./getSimilarityIndex";
import {
  normalizeLineEndings,
  normalizeLineEndingsInBytes,
} from "./getSimilarityIndexForText";

const logger = debug("git-similarity-index:files");

async function getFileContentFromDisk(filename: string): Promise<Buffer> {
  return await fs.readFile(filename);
}

async function getFileContentFromGit(filename: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    execFile(
      "git",
      ["show", `HEAD:${filename}`],
      { encoding: "buffer", maxBuffer: Infinity },
      (error, stdout, stderr) => {
        if (error) {
          return reject(new Error(stderr.toString().trim() || error.message));
        }
        resolve(stdout);
      }
    );
  });
}

/**
 * Bytes of the content read as UTF-8 text with normalized line endings,
 * the same as `Buffer.from(normalizeLineEndings(content.toString()))`.
 * Valid UTF-8 is normalized in place of decoding it to a string; invalid
 * UTF-8 goes through a string, so its bytes are replaced like before.
 */
function toNormalizedBytes(content: Buffer): Uint8Array {
  if (isUtf8(content)) {
    return normalizeLineEndingsInBytes(content);
  }
  return Buffer.from(normalizeLineEndings(content.toString("utf-8")));
}

export async function getSimilarityIndexForFiles(
  filename1: string,
  filename2: string,
  options: { useGit: boolean } = { useGit: false }
): Promise<number> {
  logger("Calculating similarity index for files", {
    filename1,
    filename2,
    options,
  });
  const read = options.useGit ? getFileContentFromGit : getFileContentFromDisk;
  const bytes1 = toNormalizedBytes(await read(filename1));
  const bytes2 = toNormalizedBytes(await read(filename2));
  return getSimilarityIndexForBytes(bytes1, bytes2);
}

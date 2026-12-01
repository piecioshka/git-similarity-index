import debug from "debug";

const logger = debug("git-similarity-index:bytes");

/*
 * A port of the rename score from Git: `hash_chars()` and
 * `diffcore_count_changes()` in diffcore-delta.c, and
 * `estimate_similarity()` in diffcore-rename.c.
 *
 * The content is cut into chunks that end with LF or are 64 bytes long,
 * whichever comes first. Each chunk is hashed into one of HASHBASE buckets
 * and every bucket counts the bytes of its chunks. The bytes "copied" from
 * the source are the sum of min(source count, destination count) over all
 * buckets, and the score is copied bytes / max(source size, destination size).
 * The hash is the same as in Git, so two different chunks that collide in
 * Git also collide here, and the result is the same as Git's.
 */

const HASHBASE = 107927;
const MAX_CHUNK_SIZE = 64;
const BINARY_SNIFF_SIZE = 8000;
const LF = 10;
const CR = 13;

/**
 * Bytes of a content: a `number[]` (one number per byte), a `Uint8Array`
 * or a `Buffer`.
 */
export type Bytes = ArrayLike<number>;

/**
 * Git treats content with a NUL byte in the first 8000 bytes as binary
 * (`buffer_is_binary()` in xdiff-interface.c).
 */
function isBinary(bytes: Bytes): boolean {
  const limit = Math.min(bytes.length, BINARY_SNIFF_SIZE);
  for (let i = 0; i < limit; i++) {
    if (bytes[i] === 0) return true;
  }
  return false;
}

function hashValue(accum1: number, accum2: number): number {
  return ((accum1 + Math.imul(accum2, 0x61)) >>> 0) % HASHBASE;
}

/**
 * Map of chunk hash to the number of bytes in chunks with that hash.
 */
function countChunks(bytes: Bytes): Map<number, number> {
  const counts = new Map<number, number>();
  const add = (hash: number, size: number) =>
    counts.set(hash, (counts.get(hash) ?? 0) + size);
  const isText = !isBinary(bytes);
  let size = 0;
  let accum1 = 0;
  let accum2 = 0;

  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i] & 0xff;
    // Ignore CR in a CRLF sequence if text
    if (isText && c === CR && bytes[i + 1] === LF) continue;

    const old1 = accum1;
    accum1 = ((accum1 << 7) ^ (accum2 >>> 25)) >>> 0;
    accum2 = ((accum2 << 7) ^ (old1 >>> 25)) >>> 0;
    accum1 = (accum1 + c) >>> 0;
    size++;
    if (size < MAX_CHUNK_SIZE && c !== LF) continue;

    add(hashValue(accum1, accum2), size);
    size = 0;
    accum1 = 0;
    accum2 = 0;
  }
  if (size > 0) {
    add(hashValue(accum1, accum2), size);
  }
  return counts;
}

/**
 * Joins lines into one content without copying when there is only one line.
 * Lines given as `Uint8Array` are joined into a `Uint8Array`; as soon as one
 * line is a plain array, the result is a `number[]`, so values outside of
 * 0-255 are kept exactly like before.
 */
function flatten(lines: ReadonlyArray<Bytes>): Bytes {
  if (lines.length === 1) return lines[0];
  if (lines.every((line) => line instanceof Uint8Array)) {
    let size = 0;
    for (const line of lines) size += line.length;
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const line of lines) {
      bytes.set(line, offset);
      offset += line.length;
    }
    return bytes;
  }
  const bytes: number[] = [];
  for (const line of lines) {
    for (let i = 0; i < line.length; i++) bytes.push(line[i]);
  }
  return bytes;
}

/**
 * Number of bytes of the source that are also present in the destination.
 */
function countCopiedBytes(source: Bytes, destination: Bytes): number {
  const sourceCounts = countChunks(source);
  const destinationCounts = countChunks(destination);
  let copied = 0;
  for (const [hash, sourceCount] of sourceCounts) {
    copied += Math.min(sourceCount, destinationCounts.get(hash) ?? 0);
  }
  return copied;
}

/**
 * Similarity index of two contents given as flat bytes, see
 * `getSimilarityIndex`.
 */
export function getSimilarityIndexForBytes(bytes1: Bytes, bytes2: Bytes): number {
  const maxSize = Math.max(bytes1.length, bytes2.length);
  // Identical contents are an exact rename in Git (100%), also when empty.
  if (maxSize === 0) {
    return 100;
  }
  const copied = countCopiedBytes(bytes1, bytes2);
  return Math.floor((copied * 10000) / maxSize) / 100;
}

/**
 * Similarity index of two contents given as lines of bytes (see
 * `getLinesBytes`), in percent, rounded down to two decimals, so
 * `Math.floor(result)` is the percent Git reports for a rename.
 *
 * A line can be a `number[]`, a `Uint8Array` or a `Buffer`; the result is
 * the same for the same bytes.
 * The bytes are used as they are: line endings are not normalized here.
 * The arguments are not modified.
 */
export function getSimilarityIndex(
  lineBytes1: ReadonlyArray<Bytes>,
  lineBytes2: ReadonlyArray<Bytes>
): number {
  logger("Calculating similarity index for bytes", {
    lines1: lineBytes1.length,
    lines2: lineBytes2.length,
  });
  return getSimilarityIndexForBytes(flatten(lineBytes1), flatten(lineBytes2));
}

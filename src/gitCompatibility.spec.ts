import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, expect, suite } from "vitest";
import { getLinesBytes } from "./getSimilarityIndexForText";
import { getSimilarityIndex } from "./getSimilarityIndex";
import { getSimilarityIndexForText } from "./getSimilarityIndexForText";

/*
 * Compares the result of this tool with the "similarity index" that Git
 * itself reports for a rename (`git diff -M --summary`). Each pair is
 * stored as two blobs in a throwaway bare repository, then two trees are
 * diffed: one with the first blob as `a.txt`, one with the second as `b.txt`.
 */

const rootDir = path.join(__dirname, "..");
let gitDir = "";

function git(args: string[], input?: string): string {
  return execFileSync(
    "git",
    [
      "--git-dir",
      gitDir,
      "-c",
      "core.autocrlf=false",
      "-c",
      "diff.renames=true",
      ...args,
    ],
    { encoding: "utf-8", input }
  ).trim();
}

function tree(blob: string, name: string): string {
  return git(["mktree"], `100644 blob ${blob}\t${name}\n`);
}

/**
 * Similarity in percent reported by Git for a rename of `text1` into `text2`,
 * or `null` when Git does not detect a rename at all (below 1%).
 */
function gitSimilarity(text1: string, text2: string): number | null {
  const blob1 = git(["hash-object", "-w", "--stdin"], text1);
  const blob2 = git(["hash-object", "-w", "--stdin"], text2);
  const summary = git([
    "diff",
    "--no-color",
    "-M1%",
    "--summary",
    tree(blob1, "a.txt"),
    tree(blob2, "b.txt"),
  ]);
  const match = summary.match(/rename a\.txt => b\.txt \((\d+)%\)/);
  return match ? Number(match[1]) : null;
}

function toLines(text: string): number[][] {
  return getLinesBytes([...Buffer.from(text)]);
}

function seededLines(seed: number, count: number): string[] {
  let state = seed;
  const lines: string[] = [];
  for (let i = 0; i < count; i++) {
    state = (state * 1103515245 + 12345) % 2147483648;
    lines.push(`line ${state % 97} ${"x".repeat(state % 90)}\n`);
  }
  return lines;
}

const mocks = {
  file1: fs.readFileSync(path.join(rootDir, "mocks/file1.txt"), "utf-8"),
  file2: fs.readFileSync(path.join(rootDir, "mocks/file2.txt"), "utf-8"),
};
const longLine = "0123456789".repeat(10);
const random1 = seededLines(7, 40);
const random2 = [...random1.slice(5, 30), ...seededLines(11, 20)];

// Pairs without "\r", where line ending normalization is a no-op.
const pairs: { name: string; text1: string; text2: string }[] = [
  { name: "4 lines vs 3 lines", text1: "a\nb\nc\nd\n", text2: "a\nb\nc\n" },
  { name: "one line vs three", text1: "x\n", text2: "x\nx\nx\n" },
  { name: "reordered lines", text1: "a\nb\nc\nd\n", text2: "d\nc\nb\na\n" },
  { name: "duplicate lines", text1: "a\na\nb\n", text2: "a\nb\nb\n" },
  { name: "empty lines", text1: "\n\n\na\n", text2: "a\n\n" },
  { name: "missing final newline", text1: "a\nb", text2: "a\nb\n" },
  { name: "README example", text1: "a\nb\nc\n", text2: "a\nb\nc\nd" },
  { name: "mocks/file1 vs mocks/file2", text1: mocks.file1, text2: mocks.file2 },
  {
    name: "long line changed at the end (64-byte chunks)",
    text1: `${longLine}\n`,
    text2: `${longLine.slice(0, -1)}X\n`,
  },
  {
    name: "long line changed at the start (64-byte chunks)",
    text1: `${longLine}\n`,
    text2: `X${longLine.slice(1)}\n`,
  },
  { name: "multi-byte characters", text1: "zażółć\ngęślą\n", text2: "zażółć\njaźń\n" },
  { name: "nothing in common", text1: "abc\n", text2: "xyz\n" },
  {
    name: "Git hash collision (different lines, same bucket)",
    text1: "line 14003\n",
    text2: "line 28440\n",
  },
  {
    name: "random files with partial overlap",
    text1: random1.join(""),
    text2: random2.join(""),
  },
  {
    name: "random file vs its shuffled half",
    text1: random1.join(""),
    text2: random1.filter((_, i) => i % 2 === 0).reverse().join(""),
  },
  { name: "identical files", text1: "a\nb\n", text2: "a\nb\n" },
  { name: "two empty files", text1: "", text2: "" },
  { name: "empty vs non-empty file", text1: "", text2: "a\n" },
];

// Raw bytes, no normalization: Git skips "\r" only in "\r\n" pairs while
// hashing, but divides by the raw size (with every "\r").
const rawPairs: { name: string; text1: string; text2: string }[] = [
  { name: "LF vs CRLF", text1: "a\nb\nc\n", text2: "a\r\nb\r\nc\r\n" },
  { name: "CRLF vs CRLF, one line changed", text1: "a\r\nb\r\n", text2: "a\r\nc\r\n" },
  { name: "lone CR is not a line break", text1: "a\nb\nc\n", text2: "a\rb\rc\r" },
  { name: "binary content keeps CR", text1: "\0a\r\nb\n", text2: "\0a\nb\n" },
];

suite("Git compatibility", (test) => {
  beforeAll(() => {
    const tmpDir = path.join(rootDir, "tmp");
    fs.mkdirSync(tmpDir, { recursive: true });
    gitDir = fs.mkdtempSync(path.join(tmpDir, "git-compat-"));
    execFileSync("git", ["init", "--quiet", "--bare", gitDir]);
  });

  afterAll(() => {
    fs.rmSync(gitDir, { recursive: true, force: true });
  });

  test.each(pairs)(
    "getSimilarityIndexForText matches git diff -M: $name",
    ({ text1, text2 }) => {
      const expected = gitSimilarity(text1, text2) ?? 0;
      const forward = getSimilarityIndexForText(text1, text2);
      const backward = getSimilarityIndexForText(text2, text1);
      expect(Math.floor(forward)).toBe(expected);
      expect(backward).toBe(forward);
    }
  );

  test.each([...pairs, ...rawPairs])(
    "getSimilarityIndex on raw bytes matches git diff -M: $name",
    ({ text1, text2 }) => {
      const expected = gitSimilarity(text1, text2) ?? 0;
      const result = getSimilarityIndex(toLines(text1), toLines(text2));
      expect(Math.floor(result)).toBe(expected);
    }
  );
});

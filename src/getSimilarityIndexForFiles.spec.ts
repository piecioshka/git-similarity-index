import fs from "node:fs";
import path from "node:path";
import { expect, suite } from "vitest";
import { getSimilarityIndexForFiles } from "./getSimilarityIndexForFiles";
import { getSimilarityIndexForText } from "./getSimilarityIndexForText";

const tmpDir = path.join(__dirname, "../tmp");
fs.mkdirSync(tmpDir, { recursive: true });

suite("getSimilarityIndexForFiles", (test) => {
  test("should correct measure similarity index for files on disk", async () => {
    const similarityIndex = await getSimilarityIndexForFiles(
      path.join(__dirname, "../mocks/file1.txt"),
      path.join(__dirname, "../mocks/file2.txt")
    );
    expect(similarityIndex).toBe(97.58);
  });

  test("should correct measure similarity index for files in Git repo", async () => {
    const similarityIndex = await getSimilarityIndexForFiles(
      "mocks/file1.txt",
      "mocks/file2.txt",
      { useGit: true }
    );
    expect(similarityIndex).toBe(97.58);
  });

  test("should reject with an Error for non existed files in Git Repo", async () => {
    // prettier-ignore
    const promise = getSimilarityIndexForFiles(
      "mocks/file3.txt",
      "mocks/file4.md",
      { useGit: true }
    );
    await expect(promise).rejects.toBeInstanceOf(Error);
    await expect(promise).rejects.toThrow(
      "fatal: path 'mocks/file3.txt' does not exist in 'HEAD'"
    );
  });

  test("should reject with an Error for non existed files on disk", async () => {
    await expect(
      getSimilarityIndexForFiles("mocks/file1.txt", "mocks/file3.txt")
    ).rejects.toThrow("ENOENT");
  });
  test.each([
    { name: "CRLF", bytes: Buffer.from("a\r\nb\r\nc\r\n") },
    { name: "lone CR", bytes: Buffer.from("a\rb\rc\r") },
    { name: "mixed line endings", bytes: Buffer.from("a\r\nb\nc\rd\r") },
    { name: "UTF-8 BOM", bytes: Buffer.from("\ufeffa\nb\n") },
    { name: "multi-byte characters", bytes: Buffer.from("zażółć\r\njaźń\n") },
    { name: "invalid UTF-8", bytes: Buffer.from([0x61, 0xff, 0x0a, 0xc3, 0x0d]) },
    { name: "NUL byte", bytes: Buffer.from("\0a\r\nb\n") },
  ])(
    "should read files exactly like getSimilarityIndexForText: $name",
    async ({ bytes }) => {
      const dir = fs.mkdtempSync(path.join(tmpDir, "files-"));
      try {
        const file1 = path.join(dir, "1.txt");
        const file2 = path.join(dir, "2.txt");
        fs.writeFileSync(file1, bytes);
        fs.writeFileSync(file2, "a\nb\nc\n");
        const expected = getSimilarityIndexForText(
          bytes.toString("utf-8"),
          "a\nb\nc\n"
        );
        expect(await getSimilarityIndexForFiles(file1, file2)).toBe(expected);
        expect(await getSimilarityIndexForFiles(file2, file1)).toBe(expected);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  );
});

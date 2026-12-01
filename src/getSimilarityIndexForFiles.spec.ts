import path from "node:path";
import { expect, suite } from "vitest";
import { getSimilarityIndexForFiles } from "./getSimilarityIndexForFiles";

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
});

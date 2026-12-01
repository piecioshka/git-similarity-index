import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, expect, suite } from "vitest";

/*
 * Large inputs. The content used to be kept as `number[]` (one JS number
 * per byte, plus arrays of lines and a flattened copy), so a pair of 13 MB
 * files took about 1.4 GB of memory. The CLI runs here with a small V8 heap,
 * which is enough only when the bytes stay in a `Buffer`.
 */

const rootDir = path.join(__dirname, "..");
const cliPath = path.join(rootDir, "bin/cli.js");
const SIZE = 13 * 1024 * 1024;
let workDir = "";

function bigText(seed: number, mutate: boolean): string {
  let state = seed;
  const lines: string[] = [];
  let size = 0;
  for (let i = 0; size < SIZE; i++) {
    state = (state * 1103515245 + 12345) % 2147483648;
    let line = `line ${i} ${state % 1000} ${"x".repeat(state % 80)}\n`;
    if (mutate && state % 10 === 0) line = `changed ${state}\n`;
    lines.push(line);
    size += line.length;
  }
  return lines.join("");
}

function run(args: string[], cwd: string) {
  const result = spawnSync(
    process.execPath,
    ["--max-old-space-size=128", cliPath, ...args],
    { cwd, encoding: "utf-8" }
  );
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

suite("Large files", (test) => {
  beforeAll(() => {
    const tmpDir = path.join(rootDir, "tmp");
    fs.mkdirSync(tmpDir, { recursive: true });
    workDir = fs.mkdtempSync(path.join(tmpDir, "large-files-"));
    fs.writeFileSync(path.join(workDir, "a.txt"), bigText(7, false));
    fs.writeFileSync(path.join(workDir, "b.txt"), bigText(7, true));
  });

  afterAll(() => {
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  test("compares a pair of 13 MB files with a 128 MB heap", () => {
    const { code, stdout, stderr } = run(["a.txt", "b.txt"], workDir);
    expect(stderr).toBe("");
    expect(code).toBe(0);
    expect(Number(stdout.trim())).toBeGreaterThan(50);
    expect(Number(stdout.trim())).toBeLessThan(100);
  });

  test("compares a pair of 13 MB files with --use-git", () => {
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: workDir, stdio: "ignore" });
    git("init", "--quiet");
    git("add", "a.txt", "b.txt");
    git(
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.com",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "--quiet",
      "-m",
      "test"
    );
    const fromDisk = run(["a.txt", "b.txt"], workDir);
    const fromGit = run(["a.txt", "b.txt", "--use-git"], workDir);
    expect(fromGit.stderr).toBe("");
    expect(fromGit.code).toBe(0);
    expect(fromGit.stdout).toBe(fromDisk.stdout);
  });
});

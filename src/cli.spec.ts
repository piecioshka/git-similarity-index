import { spawnSync } from "node:child_process";
import path from "node:path";
import { expect, suite } from "vitest";
import pkg from "../package.json";

const rootDir = path.join(__dirname, "..");
const cliPath = path.join(rootDir, "bin/cli.js");

function run(...args: string[]) {
  const result = spawnSync(process.execPath, [cliPath, ...args], {
    cwd: rootDir,
    encoding: "utf-8",
  });
  return {
    code: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

suite("CLI", (test) => {
  test("--help prints usage and exits with 0", () => {
    const { code, stdout, stderr } = run("--help");
    expect(code).toBe(0);
    expect(stdout).toContain("Usage: git-similarity-index");
    expect(stderr).toBe("");
  });

  test("-h is an alias of --help", () => {
    const { code, stdout } = run("-h");
    expect(code).toBe(0);
    expect(stdout).toContain("Usage: git-similarity-index");
  });

  test("--version prints the version from package.json and exits with 0", () => {
    const { code, stdout } = run("--version");
    expect(code).toBe(0);
    expect(stdout.trim()).toBe(pkg.version);
  });

  test("-v is an alias of --version", () => {
    const { code, stdout } = run("-v");
    expect(code).toBe(0);
    expect(stdout.trim()).toBe(pkg.version);
  });

  test("prints the similarity index and exits with 0", () => {
    const { code, stdout, stderr } = run("mocks/file1.txt", "mocks/file2.txt");
    expect(code).toBe(0);
    expect(stdout.trim()).toBe("46.34");
    expect(stderr).toBe("");
  });

  test("supports --use-git", () => {
    const { code, stdout } = run(
      "mocks/file1.txt",
      "mocks/file2.txt",
      "--use-git"
    );
    expect(code).toBe(0);
    expect(stdout.trim()).toBe("46.34");
  });

  test("missing file prints a one-line error and exits with 1", () => {
    const { code, stdout, stderr } = run("mocks/file1.txt", "mocks/nope.txt");
    expect(code).toBe(1);
    expect(stdout).toBe("");
    expect(stderr.trim().split("\n")).toHaveLength(1);
    expect(stderr).toContain("mocks/nope.txt");
    expect(stderr).not.toMatch(/\n\s+at /);
  });

  test("file outside of the Git repo with --use-git exits with 1", () => {
    const { code, stderr } = run(
      "mocks/file1.txt",
      "mocks/nope.txt",
      "--use-git"
    );
    expect(code).toBe(1);
    expect(stderr.trim().split("\n")).toHaveLength(1);
    expect(stderr).toContain("fatal: path 'mocks/nope.txt' does not exist");
    expect(stderr).not.toMatch(/\n\s+at /);
  });

  test.each([
    { args: [] },
    { args: ["mocks/file1.txt"] },
    { args: ["a", "b", "c"] },
  ])(
    "$args.length argument(s) is a usage error (exit 2)",
    ({ args }: { args: string[] }) => {
      const { code, stdout, stderr } = run(...args);
      expect(code).toBe(2);
      expect(stdout).toBe("");
      expect(stderr).toContain("Usage: git-similarity-index");
    }
  );

  test("unknown flag is a usage error (exit 2)", () => {
    const { code, stderr } = run(
      "mocks/file1.txt",
      "mocks/file2.txt",
      "--nope"
    );
    expect(code).toBe(2);
    expect(stderr).toContain("unknown option '--nope'");
  });
});

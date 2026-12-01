#!/usr/bin/env node

const { getSimilarityIndexForFiles } = require("../dist/");
const pkg = require("../package.json");

const EXIT_ERROR = 1;
const EXIT_USAGE = 2;

const USAGE = `Usage: git-similarity-index <path/to/file1> <path/to/file2> [--use-git]

Options:
  --use-git\tChange file access to use git commands instead of file system
  -h, --help\tDisplay this help and exit
  -v, --version\tDisplay the version and exit

Examples:
  git-similarity-index path/to/file1.txt path/to/file2.txt
  git-similarity-index path/to/file1.txt path/to/file2.txt --use-git`;

function displayHeader() {
  const author = `${pkg.author.name} <${pkg.author.email}> ${pkg.author.url}`;
  console.log(`${pkg.name} v${pkg.version}`);
  console.log(`Copyright (c) ${new Date().getFullYear()} ${author}\n`);
}

function usageError(message) {
  console.error(`${pkg.name}: ${message}\n`);
  console.error(USAGE);
  process.exitCode = EXIT_USAGE;
}

function parseArgs(args) {
  const files = [];
  const options = { useGit: false };
  for (const arg of args) {
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg === "-v" || arg === "--version") return { version: true };
    if (arg === "--use-git") {
      options.useGit = true;
    } else if (arg.startsWith("-") && arg !== "-") {
      return { error: `unknown option '${arg}'` };
    } else {
      files.push(arg);
    }
  }
  if (files.length !== 2) {
    return { error: `expected 2 files, got ${files.length}` };
  }
  return { files, options };
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));

  if (parsed.help) {
    displayHeader();
    console.log(USAGE);
    return;
  }
  if (parsed.version) {
    console.log(pkg.version);
    return;
  }
  if (parsed.error) {
    usageError(parsed.error);
    return;
  }

  const [filename1, filename2] = parsed.files;
  try {
    console.log(
      await getSimilarityIndexForFiles(filename1, filename2, parsed.options)
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`${pkg.name}: ${message.split("\n")[0]}`);
    process.exitCode = EXIT_ERROR;
  }
}

main();

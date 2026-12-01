# git-similarity-index

[![cli-available](https://badgen.net/static/cli/available/?icon=terminal)](#cli)
[![node version](https://img.shields.io/node/v/git-similarity-index.svg)](https://www.npmjs.com/package/git-similarity-index)
[![npm version](https://badge.fury.io/js/git-similarity-index.svg)](https://badge.fury.io/js/git-similarity-index)
[![downloads count](https://img.shields.io/npm/dt/git-similarity-index.svg)](https://www.npmjs.com/package/git-similarity-index)
[![size](https://packagephobia.com/badge?p=git-similarity-index)](https://packagephobia.com/result?p=git-similarity-index)
[![license](https://img.shields.io/npm/l/git-similarity-index.svg)](https://piecioshka.mit-license.org)
[![github-ci](https://github.com/piecioshka/git-similarity-index/actions/workflows/ci.yml/badge.svg)](https://github.com/piecioshka/git-similarity-index/actions/workflows/ci.yml)

🔨 Calculates the similarity index between two files.

![](demo/git-similarity-index.gif)

## Motivation

I would like to calculate the similarity between two files. Unfortunately, but Git does not provide a command that would count the ‘similarity index’. Therefore, I decided to write such a tool myself that counts this index.

![](./screenshots/demo-similarity-index.png)

## CLI

```bash
npm install -g git-similarity-index

git-similarity-index mocks/file1.txt mocks/file2.txt
# or
git-similarity-index mocks/file1.txt mocks/file2.txt --use-git

git-similarity-index --help
git-similarity-index --version
```

Exit codes:

- `0` - success (also for `--help` and `--version`),
- `1` - runtime error, e.g. a missing file or a file that is not in `HEAD` with `--use-git` (a one-line message is printed to stderr),
- `2` - usage error, e.g. a wrong number of files or an unknown option.

## How it is calculated

The result is the same number that Git prints as `similarity index` for a rename (`git diff -M`), computed with a port of Git's own code (`diffcore-delta.c` and `estimate_similarity()` in `diffcore-rename.c`):

1. Each file is cut into chunks that end with a line feed or are 64 bytes long, whichever comes first.
2. Chunks are hashed with Git's hash into one of 107927 buckets, and each bucket counts the bytes of its chunks. Like in Git, two different chunks that land in the same bucket count as the same chunk.
3. The copied bytes are the sum of `min(bytes in file 1, bytes in file 2)` over all buckets.
4. The similarity index is `copied bytes / max(size of file 1, size of file 2) * 100`.

The result does not depend on the order of the files, and duplicated lines count only as many times as they appear in both files.

Rounding: Git rounds down to a whole percent (`75%`), this tool rounds down to two decimals (`75`, `66.66`), so `Math.floor(result)` is exactly the percent Git reports.

Edge cases, the same as in Git:

- two identical files, also two empty files: `100` (Git treats them as an exact rename),
- an empty file and a non-empty file: `0`,
- a pair with nothing in common: `0`.

Git reports a rename only when the similarity is at least the `-M` threshold (50% by default), this tool always prints the number.

## Line endings

Before comparing, `getSimilarityIndexForText`, `getSimilarityIndexForFiles` and the CLI normalize line endings: `\r\n` (CRLF) and a lone `\r` (CR) are converted to `\n` (LF). The same text saved with LF and with CRLF has a similarity index of `100`.

This is the only place where the tool differs from Git on purpose. For files without `\r` the result is the same as in Git. Git skips the `\r` in every `\r\n` pair while hashing chunks, but divides by the raw file size with every `\r`, and it does not treat a lone `\r` as a line break. So `git diff -M` reports a file converted from LF to CRLF as a rename with a lower similarity (e.g. `a\nb\nc\n` to `a\r\nb\r\nc\r\n` is `66%`), while this tool reports `100`.

`getSimilarityIndex` does not normalize anything: given raw bytes, it gives the same result as Git also for CRLF, CR and binary content (a NUL byte in the first 8000 bytes, where Git does not skip `\r`).

## Usage

### `getSimilarityIndex` + `getLinesBytes`

```js
import { getSimilarityIndex, getLinesBytes } from "git-similarity-index";

(function () {
  const toBytes = (text) => Buffer.from(text).toJSON().data;

  const firstPattern = "a\n";
  const secondPattern = "a\nb";
  const similarityIndex = getSimilarityIndex(
    getLinesBytes(toBytes(firstPattern)),
    getLinesBytes(toBytes(secondPattern)),
  );
  console.log(similarityIndex); // 66.66
})();
```

`getLinesBytes` and `getSimilarityIndex` take bytes as a `number[]`, a `Uint8Array` or a `Buffer` (e.g. `getLinesBytes(Buffer.from(text))`), with the same result for the same bytes.

### `getSimilarityIndexForText`

```js
import { getSimilarityIndexForText } from "git-similarity-index";

(function () {
  const firstPattern = "a\nb\nc\n";
  const secondPattern = "a\nb\nc\nd";
  const similarityIndex = getSimilarityIndexForText(
    firstPattern,
    secondPattern,
  );
  console.log(similarityIndex); // 85.71
})();
```

### `getSimilarityIndexForFiles`

```js
import { getSimilarityIndexForFiles } from "git-similarity-index";

(async function () {
  const similarityIndex = await getSimilarityIndexForFiles(
    "mocks/file1.txt",
    "mocks/file2.txt",
  );
  console.log(similarityIndex); // 97.58
})();
```

### `getSimilarityIndexForFiles` (with `useGit` option)

```js
import { getSimilarityIndexForFiles } from "git-similarity-index";

(async function () {
  const similarityIndex = await getSimilarityIndexForFiles(
    "mocks/file1.txt",
    "mocks/file2.txt",
    { useGit: true },
  );
  console.log(similarityIndex); // 97.58
})();
```

## Debug

The tool itself uses the `debug` library. You can enable debugging by setting the `DEBUG` environment variable.

```bash
# to display all logs
DEBUG=git-similarity-index:* git-similarity-index mocks/file1.txt mocks/file2.txt

# focus only of bytes
DEBUG=git-similarity-index:bytes git-similarity-index mocks/file1.txt mocks/file2.txt

# focus only of text
DEBUG=git-similarity-index:text git-similarity-index mocks/file1.txt mocks/file2.txt

# focus only of files
DEBUG=git-similarity-index:files git-similarity-index mocks/file1.txt mocks/file2.txt
```

## Changelog

See [CHANGELOG.md](CHANGELOG.md), including the migration notes from 1.x to 2.0.0.

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2024

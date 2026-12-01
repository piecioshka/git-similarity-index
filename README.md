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

## Line endings

Before comparing, line endings are normalized: `\r\n` (CRLF) and a lone `\r` (CR) are converted to `\n` (LF). The same text saved with LF and with CRLF has a similarity index of `100`.

Git does something similar when it detects renames: for text files it skips the `\r` in every `\r\n` pair while hashing lines (`diffcore-delta.c`), so `git diff -M` reports a file converted from LF to CRLF as a 100% rename. Git does not treat a lone `\r` as a line break, though, so for files with old Mac (CR-only) line endings this tool reports a higher similarity than Git would.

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
    toBytes(secondPattern).length,
  );
  console.log(similarityIndex); // 66.67
})();
```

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
  console.log(similarityIndex); // 46.34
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
  console.log(similarityIndex); // 46.34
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

## License

[The MIT License](https://piecioshka.mit-license.org) @ 2024

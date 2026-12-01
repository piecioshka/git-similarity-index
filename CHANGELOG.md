# Changelog

## 2.0.1 (2026-12-02)

- Lower memory use for big files. The content used to be kept as `number[]` (one JS number per byte, plus an array per line and a flattened copy), so a pair of 13 MB files took about 1.4 GB of memory and a pair of 100 MB files crashed with "JavaScript heap out of memory". The files and text APIs and the CLI now keep the bytes in a `Buffer`: the 13 MB pair takes about 130 MB, the 100 MB pair about 390 MB. The results are the same, bit for bit.
- `getSimilarityIndex` and `getLinesBytes` accept a `Uint8Array` (or a `Buffer`) as well as a `number[]`, with the same result for the same bytes. The `number[]` form still works.
- `--use-git` (and `getSimilarityIndexForFiles` with `useGit`) works for files bigger than 1 MB. It used to fail with "stdout maxBuffer length exceeded".
- Debug logs (`DEBUG=git-similarity-index:*`) print sizes instead of the whole content.

## 2.0.0 (2026-12-01)

The similarity index is now the same number that `git diff -M` reports for a rename (`Math.floor(result)` is Git's percent). The code is a port of Git's `diffcore-delta.c` and `estimate_similarity()` from `diffcore-rename.c`.

### Migration from 1.x

The results change for the same files, so check any thresholds you compare them with.

| Input                                  | 1.x     | 2.0.0   | Why                                                                            |
| -------------------------------------- | ------- | ------- | ------------------------------------------------------------------------------ |
| 4 lines `a b c d` vs 3 lines `a b c`   | `100`   | `75`    | 1.x divided by the size of the second file only, Git divides by the bigger one |
| 3 lines `a b c` vs 4 lines `a b c d`   | `75`    | `75`    | the result no longer depends on the order of the files                         |
| `mocks/file1.txt` vs `mocks/file2.txt` | `46.34` | `97.58` | lines are compared in Git's 64-byte chunks, not as whole lines                 |
| two empty files                        | `0`     | `100`   | Git treats two identical files as an exact rename                              |
| result with more than two decimals     | rounded | cut     | rounded down, so `Math.floor` gives Git's percent                              |

Other breaking changes:

- `getSimilarityIndex(lineBytes1, lineBytes2)` takes two arguments, the size argument is gone, and it no longer empties the arrays it is given.
- Duplicated lines count only as many times as they appear in both files.
- `engines.node` is `>=20`.

### Line endings

`getSimilarityIndexForText`, `getSimilarityIndexForFiles` and the CLI normalize line endings before comparing: `\r\n` (CRLF) and a lone `\r` (CR) become `\n` (LF), so the same text with LF and with CRLF gives `100` (this came in 1.3.0; up to 1.2.7 it gave `0`). This is the only place where the tool differs from Git on purpose: Git skips `\r` in `\r\n` while hashing, but divides by the size with every `\r`, so it reports `a\nb\nc\n` vs `a\r\nb\r\nc\r\n` as `66%`. `getSimilarityIndex` does not normalize anything and gives Git's result for raw bytes (`66.66` here).

## 1.3.0 (2026-12-01)

- The CLI exits with `0` for `--help`/`-h` and `--version`/`-v`, with `1` and a one-line message for runtime errors, with `2` for usage errors.
- CRLF and lone CR are normalized to LF before comparing (new `normalizeLineEndings` export).
- `getSimilarityIndexForFiles` with `useGit` rejects with an `Error` instead of a string.

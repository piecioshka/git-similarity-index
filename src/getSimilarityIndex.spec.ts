import { suite, expect } from "vitest";
import { getSimilarityIndex } from "./getSimilarityIndex";
import { getLinesBytes } from "./getSimilarityIndexForText";

const bytes = (text: string) => [...Buffer.from(text)];

suite("getSimilarityIndex", (test) => {
  test.each([
    {
      lineBytes1: [],
      lineBytes2: [],
      expected: 100,
    },
    {
      lineBytes1: [],
      lineBytes2: [[97, 10]],
      expected: 0,
    },
    {
      lineBytes1: [[1]],
      lineBytes2: [[1, 2], [3]],
      expected: 0,
    },
    {
      lineBytes1: [[1, 10]],
      lineBytes2: [[1, 10], [3]],
      expected: 66.66,
    },
    {
      // prettier-ignore
      lineBytes1: [[1, 2], [3, 4]],
      // prettier-ignore
      lineBytes2: [[5, 6], [7, 8]],
      expected: 0,
    },
    {
      // prettier-ignore
      lineBytes1: [[1, 2], [3, 4]],
      // prettier-ignore
      lineBytes2: [[1, 2], [3, 4]],
      expected: 100,
    },
    {
      // prettier-ignore
      lineBytes1: [[1, 2, 10], [3, 4, 10]],
      // prettier-ignore
      lineBytes2: [[1, 2, 10], [7, 8, 10]],
      expected: 50,
    },
    {
      lineBytes1: [[97, 10], [98, 10], [99, 10], [100, 10]],
      lineBytes2: [[97, 10], [98, 10], [99, 10]],
      expected: 75,
    },
  ])(
    "should return $expected",
    ({ lineBytes1, lineBytes2, expected }) => {
      expect(getSimilarityIndex(lineBytes1, lineBytes2)).toBe(expected);
    }
  );

  test("should divide by the size of the bigger file, like Git", () => {
    const big = [bytes("a\n"), bytes("b\n"), bytes("c\n"), bytes("d\n")];
    const small = [bytes("a\n"), bytes("b\n"), bytes("c\n")];
    expect(getSimilarityIndex(big, small)).toBe(75);
    expect(getSimilarityIndex(small, big)).toBe(75);
  });

  test("should count duplicated lines only as many times as they are shared", () => {
    const three = [bytes("x\n"), bytes("x\n"), bytes("x\n")];
    const one = [bytes("x\n")];
    expect(getSimilarityIndex(three, one)).toBe(33.33);
    expect(getSimilarityIndex(one, three)).toBe(33.33);
  });

  test("should round down to two decimals, so Math.floor gives Git's percent", () => {
    // 2 of 3 bytes shared: 66.666...%, Git prints 66%
    expect(getSimilarityIndex([[1, 10]], [[1, 10], [3]])).toBe(66.66);
  });

  test("should cut lines longer than 64 bytes into chunks, like Git", () => {
    const long = [...Buffer.from("x".repeat(64))];
    // the first 64-byte chunk is shared, the rest ("a\n" vs "b\n") is not
    expect(getSimilarityIndex([[...long, 97, 10]], [[...long, 98, 10]])).toBe(96.96);
  });

  test("should skip CR in CRLF, but divide by the size with CR, like Git", () => {
    const lf = [bytes("a\n"), bytes("b\n"), bytes("c\n")];
    const crlf = [bytes("a\r\n"), bytes("b\r\n"), bytes("c\r\n")];
    expect(getSimilarityIndex(lf, crlf)).toBe(66.66);
  });

  test("should not modify the arguments", () => {
    const lineBytes1 = [
      [97, 10],
      [98, 10],
    ];
    const lineBytes2 = [
      [97, 10],
      [98, 10],
    ];
    getSimilarityIndex(lineBytes1, lineBytes2);
    expect(lineBytes1).toEqual([
      [97, 10],
      [98, 10],
    ]);
    expect(lineBytes2).toEqual([
      [97, 10],
      [98, 10],
    ]);
  });
  test.each([
    { text1: "a\nb\nc\nd\n", text2: "a\nb\nc\n" },
    { text1: "a\nb\nc\n", text2: "a\r\nb\r\nc\r\n" },
    { text1: "\0a\r\nb\n", text2: "\0a\nb\n" },
    { text1: `${"x".repeat(200)}\n`, text2: `${"x".repeat(199)}y\n` },
    { text1: "zażółć\ngęślą\n", text2: "zażółć\njaźń\n" },
    { text1: "", text2: "a\n" },
  ])(
    "should give the same result for number[] and Uint8Array lines: $text1",
    ({ text1, text2 }) => {
      const asNumbers = (text: string) =>
        getLinesBytes([...Buffer.from(text)]);
      const asUint8Arrays = (text: string) =>
        asNumbers(text).map((line) => Uint8Array.from(line));
      const expected = getSimilarityIndex(asNumbers(text1), asNumbers(text2));
      expect(
        getSimilarityIndex(asUint8Arrays(text1), asUint8Arrays(text2))
      ).toBe(expected);
      expect(getSimilarityIndex(asNumbers(text1), asUint8Arrays(text2))).toBe(
        expected
      );
      expect(
        getSimilarityIndex([Buffer.from(text1)], [Buffer.from(text2)])
      ).toBe(expected);
    }
  );

  test("getLinesBytes should accept number[] and Uint8Array", () => {
    const text = "a\nbc\n\nd";
    expect(getLinesBytes(Buffer.from(text))).toEqual(
      getLinesBytes([...Buffer.from(text)])
    );
    expect(getLinesBytes(new Uint8Array())).toEqual([[]]);
  });
});

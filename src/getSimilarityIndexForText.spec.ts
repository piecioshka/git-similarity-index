import { suite, expect } from "vitest";
import { getSimilarityIndexForText } from "./getSimilarityIndexForText";

suite("getSimilarityIndexForText", (test) => {
  test.each([
    {
      text1: "e",
      text2: "d\ne",
      expected: 33.33,
    },
    {
      text1: "d\ne",
      text2: "c\nd\ne",
      expected: 60,
    },
    {
      text1: "c\nd\ne",
      text2: "b\nc\nd\ne",
      expected: 71.42,
    },
    {
      text1: "b\nc\nd\ne",
      text2: "a\nb\nc\nd\ne",
      expected: 77.77,
    },
    {
      text1: "a\nb\nc\nd\ne",
      text2: "b\ne",
      expected: 33.33,
    },
  ])("should return $expected", ({ text1, text2, expected }) => {
    const result = getSimilarityIndexForText(text1, text2);
    expect(result).toBe(expected);
  });

  test("should be symmetric", () => {
    expect(getSimilarityIndexForText("a\nb\nc\nd\n", "a\nb\nc\n")).toBe(75);
    expect(getSimilarityIndexForText("a\nb\nc\n", "a\nb\nc\nd\n")).toBe(75);
  });

  test("should return 100 for two empty texts and 0 for empty vs non-empty", () => {
    expect(getSimilarityIndexForText("", "")).toBe(100);
    expect(getSimilarityIndexForText("", "a\n")).toBe(0);
    expect(getSimilarityIndexForText("a\n", "")).toBe(0);
  });

  test("should ignore the difference between LF and CRLF line endings", () => {
    const lf = "a\nb\nc\n";
    const crlf = "a\r\nb\r\nc\r\n";
    expect(getSimilarityIndexForText(lf, crlf)).toBe(100);
    expect(getSimilarityIndexForText(crlf, lf)).toBe(100);
  });

  test("should treat a lone CR as a line ending", () => {
    expect(getSimilarityIndexForText("a\nb\nc\n", "a\rb\rc\r")).toBe(100);
  });

  test("should normalize mixed line endings", () => {
    const mixed = "a\r\nb\nc\rd";
    expect(getSimilarityIndexForText("a\nb\nc\nd", mixed)).toBe(100);
    expect(getSimilarityIndexForText(mixed, "a\r\nb\r\nc\r\nd")).toBe(100);
    expect(getSimilarityIndexForText("a\nb\n", mixed)).toBe(
      getSimilarityIndexForText("a\nb\n", "a\nb\nc\nd")
    );
  });
});

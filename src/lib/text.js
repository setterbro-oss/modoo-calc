export const MAX_TEXT_LENGTH = 1_000_000;

function canSegment() {
  return typeof Intl !== "undefined" && typeof Intl.Segmenter === "function";
}

function countGraphemes(text) {
  if (canSegment()) {
    let count = 0;
    for (const _ of new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(text)) count += 1;
    return count;
  }
  return Array.from(text).length; // fallback: code points
}

/**
 * Count a text in several ways. These numbers differ on purpose:
 * - chars: user-perceived characters (an emoji family or a decomposed Hangul syllable counts as 1)
 * - utf8Bytes: real UTF-8 size (Hangul 3 bytes, ASCII 1 byte, most emoji 4 bytes)
 * - twoByteStyleBytes: Hangul and every other non-ASCII character = 2 bytes, ASCII = 1 byte.
 *   This approximates how EUC-KR/CP949 based systems count; it is not an exact encoder.
 * - graphemeExact: false when the browser has no Intl.Segmenter; then `chars` falls back to counting
 *   code points, which can overcount emoji sequences and combined characters.
 */
export function analyzeText(text) {
  if (typeof text !== "string") throw new TypeError("텍스트를 입력해 주세요.");
  if (text.length > MAX_TEXT_LENGTH) {
    throw new RangeError("텍스트가 너무 깁니다. 100만 자 이하로 입력해 주세요.");
  }

  let twoByteStyleBytes = 0;
  let codePoints = 0;
  for (const character of text) {
    codePoints += 1;
    twoByteStyleBytes += character.codePointAt(0) <= 0x7f ? 1 : 2;
  }

  return {
    chars: countGraphemes(text),
    charsWithoutSpaces: countGraphemes(text.replace(/\s/g, "")),
    codePoints,
    lines: text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length,
    utf8Bytes: new TextEncoder().encode(text).length,
    twoByteStyleBytes,
    graphemeExact: canSegment()
  };
}

// Picks the Korean particle (josa) that matches the last sound of a word, number or date text.
// Pair format: "받침 있을 때/받침 없을 때", for example "은/는", "이/가", "을/를", "과/와", "으로/로".

// How digits are read aloud: 영 일 이 삼 사 오 육 칠 팔 구
const DIGIT_BATCHIM = [true, true, false, true, false, false, true, true, true, false];
const DIGIT_RIEUL = [false, true, false, false, false, false, false, true, true, false]; // 일, 칠, 팔 end with ㄹ

function lastSound(text) {
  const chars = [...text];
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    const ch = chars[i];
    if (/[\s)\]}'"”’」』.,;:!?]/.test(ch)) continue; // skip closing marks and spaces
    if (ch === "%") return { batchim: false, rieul: false }; // 퍼센트
    if (/[0-9]/.test(ch)) return { batchim: DIGIT_BATCHIM[Number(ch)], rieul: DIGIT_RIEUL[Number(ch)] };
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const final = (code - 0xac00) % 28;
      return { batchim: final !== 0, rieul: final === 8 };
    }
    return null; // other characters: unknown
  }
  return null;
}

export function josaFor(text, pair) {
  const [withBatchim, withoutBatchim] = pair.split("/");
  if (!withBatchim || !withoutBatchim) throw new Error(`Invalid josa pair: ${pair}`);
  const sound = lastSound(text);
  if (!sound) return withoutBatchim;
  if (pair === "으로/로") return sound.batchim && !sound.rieul ? withBatchim : withoutBatchim;
  return sound.batchim ? withBatchim : withoutBatchim;
}

/** josa("모든 계산기", "은/는") -> "모든 계산기는" */
export function josa(text, pair) {
  return `${text}${josaFor(text, pair)}`;
}

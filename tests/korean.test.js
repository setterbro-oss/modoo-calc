import test from "node:test";
import assert from "node:assert/strict";
import { josa, josaFor } from "../src/lib/korean.js";

test("한글 단어: 받침 유무에 따른 조사", () => {
  assert.equal(josa("모든 계산기", "은/는"), "모든 계산기는");
  assert.equal(josa("모든 계산기", "이/가"), "모든 계산기가");
  assert.equal(josa("모든 계산기", "을/를"), "모든 계산기를");
  assert.equal(josa("사이트", "은/는"), "사이트는");
  assert.equal(josa("사람", "은/는"), "사람은");
  assert.equal(josa("사람", "과/와"), "사람과");
  assert.equal(josa("나무", "과/와"), "나무와");
});

test("'으로/로': 받침 ㄹ은 '로'", () => {
  assert.equal(josa("집", "으로/로"), "집으로");
  assert.equal(josa("서울", "으로/로"), "서울로");
  assert.equal(josa("나라", "으로/로"), "나라로");
  assert.equal(josa("학교", "으로/로"), "학교로");
});

test("숫자는 읽는 소리 기준 (영 일 이 삼 사 오 육 칠 팔 구)", () => {
  const expectBatchim = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  for (const [digit, has] of Object.entries(expectBatchim)) {
    assert.equal(josaFor(digit, "이/가"), has ? "이" : "가", `이/가 ${digit}`);
  }
  assert.equal(josa("0.3", "으로/로"), "0.3으로"); // 삼
  assert.equal(josa("1", "으로/로"), "1로"); // 일 (ㄹ)
  assert.equal(josa("7", "으로/로"), "7로"); // 칠 (ㄹ)
  assert.equal(josa("8", "으로/로"), "8로"); // 팔 (ㄹ)
  assert.equal(josa("6", "으로/로"), "6으로"); // 육
  assert.equal(josa("5", "으로/로"), "5로"); // 오
  assert.equal(josa("4", "이/가"), "4가");
  assert.equal(josa("3.58", "이/가"), "3.58이");
  assert.equal(josa("1,024", "이/가"), "1,024가");
});

test("금액·퍼센트·날짜 표기", () => {
  assert.equal(josa("144,000원", "과/와"), "144,000원과");
  assert.equal(josa("78,000원", "은/는"), "78,000원은");
  assert.equal(josa("10%", "이/가"), "10%가");
  assert.equal(josa("2028년 9월 26일 (화)", "이/가"), "2028년 9월 26일 (화)가");
  assert.equal(josa("2028년 9월 26일 (목)", "으로/로"), "2028년 9월 26일 (목)으로");
  assert.equal(josa("2027년 5월 15일 (토)", "으로/로"), "2027년 5월 15일 (토)로");
});

test("알 수 없는 끝 글자는 받침 없음으로 처리, 잘못된 형식은 오류", () => {
  assert.equal(josa("ABC", "은/는"), "ABC는");
  assert.equal(josa("", "은/는"), "는");
  assert.throws(() => josaFor("가", "은"), /Invalid josa pair/);
});

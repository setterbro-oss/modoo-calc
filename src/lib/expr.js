import { clean } from "./number.js";

const MAX_LENGTH = 200;
const MAX_DEPTH = 40;
const MAX_ABS = 1e21;

// number (with optional thousands separators) or one operator/parenthesis
const TOKEN = /\s*(?:(\d{1,3}(?:,\d{3})+(?:\.\d*)?|\d+(?:\.\d*)?|\.\d+)|([+\-*/^()]))/y;

function tokenize(input) {
  const text = input
    .normalize("NFKC")
    .replace(/[×✕]/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–—]/g, "-");
  const tokens = [];
  TOKEN.lastIndex = 0;
  let position = 0;
  while (position < text.length) {
    if (/^\s*$/.test(text.slice(position))) break;
    TOKEN.lastIndex = position;
    const match = TOKEN.exec(text);
    if (!match) {
      const bad = text.slice(position).trim()[0];
      throw new TypeError(`계산할 수 없는 문자가 있습니다: ${bad}`);
    }
    tokens.push(match[1] !== undefined ? { type: "number", value: Number(match[1].replace(/,/g, "")) } : { type: "op", value: match[2] });
    position = TOKEN.lastIndex;
  }
  return tokens;
}

function check(value) {
  if (!Number.isFinite(value) || Math.abs(value) >= MAX_ABS) {
    throw new RangeError("계산 결과가 너무 크거나 정의되지 않는 식입니다.");
  }
  return clean(value);
}

/**
 * Evaluate an arithmetic expression: + - * / ^ and parentheses (× ÷ − are accepted too).
 * Precedence: parentheses, ^ (right to left), unary +/-, * /, + -. So -2^2 = -4 and 2^3^2 = 512.
 * No eval(): the text is tokenized and parsed by a small recursive-descent parser.
 */
export function evaluate(expression) {
  if (typeof expression !== "string") throw new TypeError("식을 입력해 주세요.");
  if (expression.trim() === "") throw new TypeError("식을 입력해 주세요.");
  if (expression.length > MAX_LENGTH) throw new RangeError("식은 200자 이하로 입력해 주세요.");

  const tokens = tokenize(expression);
  let index = 0;
  let depth = 0;

  const peek = () => tokens[index];
  const isOp = (value) => peek() && peek().type === "op" && peek().value === value;

  function parseExpression() {
    let left = parseTerm();
    while (isOp("+") || isOp("-")) {
      const op = tokens[index++].value;
      const right = parseTerm();
      left = check(op === "+" ? left + right : left - right);
    }
    return left;
  }

  function parseTerm() {
    let left = parseUnary();
    while (isOp("*") || isOp("/")) {
      const op = tokens[index++].value;
      const right = parseUnary();
      if (op === "/") {
        if (right === 0) throw new RangeError("0으로 나눌 수 없습니다.");
        left = check(left / right);
      } else {
        left = check(left * right);
      }
    }
    return left;
  }

  function parseUnary() {
    if (isOp("+")) { index += 1; return parseUnary(); }
    if (isOp("-")) { index += 1; return check(-parseUnary()); }
    return parsePower();
  }

  function parsePower() {
    const base = parseAtom();
    if (isOp("^")) {
      index += 1;
      const exponent = parseUnary();
      return check(Math.pow(base, exponent));
    }
    return base;
  }

  function parseAtom() {
    const token = peek();
    if (!token) throw new TypeError("식이 끝나지 않았습니다. 숫자나 괄호를 확인해 주세요.");
    if (token.type === "number") { index += 1; return token.value; }
    if (token.value === "(") {
      depth += 1;
      if (depth > MAX_DEPTH) throw new RangeError("괄호가 너무 많이 중첩되었습니다.");
      index += 1;
      const inner = parseExpression();
      if (!isOp(")")) throw new TypeError("닫는 괄호가 없습니다.");
      index += 1;
      depth -= 1;
      return inner;
    }
    throw new TypeError(`'${token.value}' 위치가 올바르지 않습니다.`);
  }

  const result = parseExpression();
  if (index < tokens.length) {
    const extra = tokens[index];
    throw new TypeError(extra.type === "op" && extra.value === ")" ? "여는 괄호 없이 닫는 괄호가 있습니다." : "식의 형식이 올바르지 않습니다. 연산 기호를 확인해 주세요.");
  }
  return check(result);
}

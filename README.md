# 모두의 계산기 (Modoo Calc)

생활 계산기 11종을 제공하는 정적 웹사이트입니다. Astro로 페이지를 만들고 Cloudflare Workers Static Assets로 배포합니다. 모든 계산은 방문자의 브라우저 안에서 이루어지며 입력값은 저장하거나 전송하지 않습니다.

## 계산기 목록

할인 가격, 퍼센트, 만 나이, D-Day·날짜 차이, 기념일(100일·1000일), 평수·㎡ 환산, 글자 수·바이트, 더치페이, 학점 평균(GPA), 단위당 가격 비교, BMI

세금·급여·대출처럼 법령과 기준일에 따라 달라지는 계산은 공식 자료와 기준값 테스트를 확보한 뒤에 추가합니다.

## 프로젝트 구조

```text
src/
  data/site.js          사이트 이름, 최종 업데이트 날짜, 문의 이메일
  data/calculators.js   계산기 목록(제목·설명·관련 계산기). 홈, 사이트맵, 검증이 이 목록을 사용
  lib/                  계산 함수 (테스트 대상). 페이지는 여기서 불러와 사용
  layouts/              BaseLayout(공통 틀), CalculatorPage(계산기 페이지 틀)
  pages/                홈, 안내·개인정보·약관·문의, 404, sitemap.xml, robots.txt
  pages/calculators/    계산기별 페이지 (계산기 UI + 설명 + FAQ)
scripts/verify-dist.mjs 빌드 결과 검사 (페이지 생성, 제목·설명 중복, 내부 링크, 광고 코드)
tests/                  Node.js 내장 테스트
```

## 실행 방법

Node.js 22 이상에서 실행합니다.

```sh
npm install
npm test          # 단위 테스트 + 페이지 규칙 테스트
npm run dev       # 개발 서버
npm run build     # 빌드 후 scripts/verify-dist.mjs로 결과 검사
```

## 배포 (Cloudflare Workers Static Assets)

GitHub 저장소를 Cloudflare Workers & Pages에 연결합니다. Settings → Builds 값은 다음과 같습니다.

| 항목 | 값 |
|---|---|
| Build command | `npm test && npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |

- 테스트나 `verify-dist` 검사가 실패하면 빌드가 중단되어 배포되지 않고, 이전 정상 버전이 그대로 서비스됩니다.
- `wrangler.jsonc`의 `not_found_handling: "404-page"`로 없는 주소에는 `404.html`이 표시됩니다.

### 도메인을 연결한 뒤 할 일

1. Cloudflare → Settings → Variables and secrets (Build 쪽)에 `SITE_URL` = `https://내도메인` 을 추가합니다. 값을 넣으면 canonical 주소, `sitemap.xml`, `robots.txt`의 Sitemap 줄이 켜지고 `verify-dist`가 이를 검사합니다.
2. `src/data/site.js`의 `contactEmail`에 문의 이메일을 입력합니다.
3. Google Search Console과 네이버 서치어드바이저에 사이트를 등록하고 `sitemap.xml`을 제출합니다.

## 계산기 추가 절차

1. `src/lib/`에 계산 함수를 만들고 `tests/`에 테스트를 씁니다. 기대값은 직접 계산한 기준값이어야 하며(같은 함수의 출력을 기대값으로 쓰지 않음), 0·최대·최소·반올림 경계·잘못된 입력을 포함합니다.
2. `src/data/calculators.js`에 항목을 추가합니다(slug, 제목, 설명 50~160자, 관련 계산기 2~4개).
3. `src/pages/calculators/<slug>.astro`를 만듭니다. 기존 페이지를 복사해 `sections`(계산 방법·예시·한계), `faq`, `notes`를 새 내용으로 채웁니다. 페이지 안에서 직접 계산하지 말고 `src/lib`의 함수를 부릅니다.
4. 다른 계산기의 `related`에 새 계산기를 한 번 이상 연결합니다.
5. `npm test`와 `npm run build`가 통과하는지 확인합니다.

## 광고(AdSense)를 신청하기 전에

광고 코드는 아직 포함하지 않았고, 테스트가 광고 코드가 들어가는 것을 막고 있습니다. 아래를 갖춘 뒤에 신청하세요. 승인은 Google이 판단하므로 보장되지 않습니다.

- 본인 소유의 도메인 연결 (`*.workers.dev` 주소로는 사이트 소유 확인이 어렵습니다)
- 문의 이메일 입력, 개인정보처리방침에 실제 광고 사용 내용 반영
- 검색 노출과 실제 방문자 확인 (Search Console)
- 각 페이지의 설명 글이 계산기를 쓰는 사람에게 실제로 도움이 되는지 점검
- 광고를 넣는 단계에서는 계산 버튼·입력칸과 광고가 가깝지 않게 배치하고, 광고 코드는 `verify-dist`·테스트의 광고 금지 규칙을 승인 후 의도적으로 조정

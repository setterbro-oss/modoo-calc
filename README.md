# 모든 계산기 (Modoo Calc)

생활 계산기 17종을 제공하는 정적 웹사이트입니다. Astro로 페이지를 만들고 Cloudflare Workers Static Assets로 배포합니다. 모든 계산은 방문자의 브라우저 안에서 이루어지며 입력값은 저장하거나 전송하지 않습니다.

## 계산기 목록 (17종)

| 분류 | 계산기 |
|---|---|
| 생활·쇼핑 | 할인 가격, 더치페이(N분의 1), 단위당 가격 비교 |
| 금융·이자 | 예금·적금 이자(단리·월복리·세후), 대출 상환(원리금균등·원금균등·만기일시) |
| 수학·통계 | 퍼센트, 평균·통계(평균·중앙값·최빈값·표준편차) |
| 날짜·시간 | 만 나이, D-Day·날짜 차이, 기념일(100일·1000일), 시간 합산·근무시간 |
| 건강 | BMI(대한비만학회 기준) |
| 주거 | 평수·㎡ 환산 |
| 학업 | 학점 평균(GPA, 4.5·4.3 만점) |
| 글쓰기 | 글자 수·바이트 |
| 변환·도구 | 온라인 계산기(사칙연산), 단위 변환(길이·무게·온도·부피·넓이·속도) |

세금·급여·퇴직금처럼 법령과 기준일에 따라 달라지는 계산은 공식 자료와 기준값을 확보한 뒤에 추가합니다.

## 계산 결과를 어떻게 검증하나

1. **손으로 계산한 기준값 테스트**: 각 계산기의 대표값, 0·최대·최소, 반올림 경계, 잘못된 입력.
2. **독립 구현과의 대조**: `tools/generate-reference-fixtures.py`(파이썬, 분수·Decimal 정확 계산, 다른 알고리즘)가 만든 `tests/fixtures/reference.json`의 값과 일반 계산기 400건, 단위 변환 185건, 이자 120건, 대출 70건, 통계 80건, 시간 180건을 비교합니다. 기준값을 다시 만들려면 `python3 tools/generate-reference-fixtures.py`를 실행합니다.
3. **격자 검증**: 할인·더치페이처럼 범위가 좁은 계산은 가능한 모든 조합을 정수 계산 결과와 비교합니다.
4. **페이지 규칙 테스트**: 페이지 안에 계산식을 직접 쓰지 않기, 광고·추적 코드·쿠키·외부 스크립트 금지.
5. **문구 품질 테스트**(`tests/content-quality.test.js`): 계산기마다 소개·사용 방법·설명 섹션·FAQ·참고사항 구성, 본문 분량(내부 기준), 과장·보장 표현 금지, 페이지 간 같은 문장 복사 금지. 이 기준은 Google의 공식 기준이 아니라 이 프로젝트의 내부 점검 규칙입니다.
6. **빌드 결과 검사**(`scripts/verify-dist.mjs`): 모든 페이지 생성, 제목·설명 중복, h1 한 개, 내부 링크, 광고 코드, JSON-LD 형식.

## 프로젝트 구조

```text
src/
  data/site.js          사이트 이름, 문의 이메일, 최종 업데이트 날짜
  data/calculators.js   계산기 목록(제목·검색 제목·설명·관련 계산기). 홈, 사이트맵, 검증이 이 목록을 사용
  lib/                  계산 함수 (테스트 대상). 페이지는 여기서 불러와 사용
  layouts/              BaseLayout(공통 틀·메타·구조화 데이터), CalculatorPage(계산기 페이지 틀)
  pages/                홈, 안내·개인정보·약관·문의, 404, sitemap.xml, robots.txt
  pages/calculators/    계산기별 페이지 (계산기 UI + 설명 + FAQ)
scripts/                verify-dist.mjs(빌드 검사), page-content.mjs(문구 점검용)
tools/                  기준값 생성기(파이썬)
tests/                  Node.js 내장 테스트와 tests/fixtures/reference.json
```

## 실행 방법

Node.js 22 이상에서 실행합니다.

```sh
npm install
npm test          # 모든 테스트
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

테스트나 `verify-dist` 검사가 실패하면 빌드가 중단되어 배포되지 않고, 이전 정상 버전이 그대로 서비스됩니다.

### 도메인을 연결한 뒤 할 일

1. Cloudflare → Settings → Variables and secrets(Build)에 `SITE_URL` = `https://내도메인` 을 추가합니다. 값을 넣으면 canonical 주소, `sitemap.xml`, `robots.txt`의 Sitemap 줄, 구조화 데이터(BreadcrumbList)가 켜지고 `verify-dist`가 이를 검사합니다.
2. Google Search Console과 네이버 서치어드바이저에 사이트를 등록하고 `sitemap.xml`을 제출합니다.

## 검색 노출을 위한 원칙

- 검색 결과에 보이는 제목(`seoTitle`)과 설명은 계산기가 실제로 하는 일을 사람들이 검색하는 말(예: 디데이 계산기, 평수 계산기, 글자수 세기)로 설명합니다. 메타 keywords 태그나 보이지 않는 글자, 다른 사이트의 이름을 끼워 넣는 방식은 검색 정책에 어긋나고 효과도 없어 사용하지 않습니다.
- 페이지마다 고유한 제목·설명·본문을 만들고, 계산기끼리 관련 링크로 연결해 방문자가 다음 계산기로 이동하기 쉽게 합니다.
- 방문자를 늘리는 가장 확실한 방법은 계산이 정확하고 설명이 도움이 되는 계산기를 꾸준히 추가하는 것입니다. 새 계산기는 아래 절차로 추가합니다.

## 계산기 추가 절차

1. `src/lib/`에 계산 함수를 만들고 `tests/`에 테스트를 씁니다. 기대값은 직접 계산하거나 독립 구현으로 얻은 값이어야 하며(같은 함수의 출력을 기대값으로 쓰지 않음), 0·최대·최소·반올림 경계·잘못된 입력을 포함합니다.
2. `src/data/calculators.js`에 항목을 추가합니다(slug, 제목, 검색 제목 15~50자, 설명 50~160자, 관련 계산기 2~4개).
3. `src/pages/calculators/<slug>.astro`를 만듭니다. 기존 페이지를 참고해 `intro`, `howTo`, `sections`, `faq`, `notes`를 새 내용으로 채웁니다. 페이지 안에서 직접 계산하지 말고 `src/lib`의 함수를 부릅니다.
4. 다른 계산기의 `related`에 새 계산기를 한 번 이상 연결합니다.
5. `npm test`와 `npm run build`가 통과하는지 확인합니다.

## 광고(AdSense)를 신청하기 전에

광고 코드는 아직 포함하지 않았고, 테스트가 광고 코드가 들어가는 것을 막고 있습니다. 승인은 Google이 판단하므로 보장되지 않습니다. 신청 전에 갖출 것:

- 본인 소유의 도메인 연결 (`*.workers.dev` 주소로는 사이트 소유 확인이 어렵습니다)
- Search Console에서 색인과 실제 방문 확인
- 개인정보처리방침에 실제 광고 사용 내용 반영
- 광고를 넣는 단계에서는 계산 버튼·입력칸과 광고가 가깝지 않게 배치하고, 광고 금지 테스트 규칙은 승인 후 의도적으로 조정


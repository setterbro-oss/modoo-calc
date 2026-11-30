# 모두의 계산기 (Modoo Calc)

한국어 사용자에게 일상 계산 도구를 제공하는 정적 웹사이트입니다. Astro로 정적 페이지를 만들고, Cloudflare Workers Static Assets로 배포합니다.

## 현재 포함된 기능

- 할인 가격 계산기 (`src/pages/index.astro`)
- 계산 방법과 주의사항
- 사이트 안내 및 개인정보처리방침 초안
- Node.js 내장 테스트 (`node --test`)
- GitHub Actions 자동 테스트와 Astro 빌드
- 광고 코드 기본 비활성화 및 빌드 산출물 검사

## 프로젝트 구조

```text
src/
  lib/          계산·서식 함수 (테스트 대상)
  pages/        Astro 페이지 (계산 로직은 src/lib에서 import)
  styles/       공통 CSS
tests/          Node.js 내장 테스트
wrangler.jsonc  Cloudflare 배포 설정 (dist/ 폴더를 정적 자산으로 배포)
.github/workflows/validate-build.yml  CI (테스트 → 빌드 → 산출물 검사)
```

계산 규칙은 `src/lib/discount.js`에만 둡니다. 페이지는 이 함수를 호출만 하며, 페이지 안에 계산식을 다시 쓰지 않습니다(`tests/page-guard.test.js`가 확인).

## 실행 방법

Node.js 22 이상을 설치한 뒤 프로젝트 폴더에서 실행합니다.

```sh
npm install
npm test
npm run dev
```

정적 빌드:

```sh
npm run build
npm run preview
```

## 배포 (Cloudflare Workers Static Assets)

GitHub 저장소를 Cloudflare Workers & Pages에 연결해 사용합니다. 대시보드 **Settings → Builds**의 값은 다음과 같습니다.

| 항목 | 값 |
|---|---|
| Build command | `npm test && npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |

- `wrangler.jsonc`의 `assets.directory`가 `./dist`이므로 빌드가 먼저 `dist/`를 만들어야 합니다.
- Build command에 `npm test`가 포함되어 있어, 테스트가 실패하면 빌드와 배포가 중단됩니다.
- GitHub Actions의 CI 결과와 Cloudflare 빌드는 별개로 실행됩니다. 두 곳 모두 확인하세요.
- 무료 플랜의 한도와 조건은 바뀔 수 있으니 구축 시점에 공식 문서에서 확인합니다.

## 계산기 추가 규칙

1. 계산 함수는 `src/lib/`에 두고, 페이지에는 계산식을 직접 쓰지 않습니다.
2. 계산기마다 독립적으로 확인한 기준값 테스트를 3건 이상 추가합니다(같은 함수의 출력을 기대값으로 쓰지 않습니다).
3. 경계값, 반올림, 잘못된 입력을 테스트합니다.
4. 법정 수치나 요율을 쓰는 계산기는 공식 출처와 적용 기간을 데이터에 기록한 뒤 공개합니다.

## 정책 및 운영 메모

- 광고는 기본적으로 포함하지 않습니다. 광고는 사이트 완성과 정책 점검 이후 별도 단계에서 추가합니다.
- 개인정보처리방침은 현재 기능에 대한 초안이며, 광고·분석·쿠키 등을 추가하기 전에 실제 운영 방식에 맞게 검토해야 합니다.
- 계산기 결과가 실제 거래 조건과 다를 수 있으므로, 추가 계산 도구는 각각의 공식과 경계값을 테스트한 뒤 공개합니다.
- CI 통과와 실제 Cloudflare 배포 성공은 별개로 확인해야 합니다.

export const CATEGORIES = {
  life: "생활·쇼핑",
  finance: "금융·이자",
  math: "수학·통계",
  date: "날짜·시간",
  health: "건강",
  home: "주거",
  study: "학업",
  text: "글쓰기",
  tools: "변환·도구"
};

// One entry per calculator page: src/pages/calculators/<slug>.astro
// review (optional): 법령·세율·기준이 바뀔 수 있는 페이지의 점검 기록. lastReviewed가 null이면 아직 공식 자료로 점검하지 않았다는 뜻이다.
// 페이지 하단에 점검일이 표시되고, 방문자 기기 날짜가 nextReview 이후면 "점검 예정일이 지났다"는 안내가 자동으로 나타난다.
// title: page heading and link text. seoTitle: the <title> shown in search results.
export const calculators = [
  {
    slug: "discount",
    title: "할인 가격 계산기",
    seoTitle: "할인 계산기 - 할인율·할인 금액·최종 가격 계산",
    category: "life",
    description: "상품 가격과 할인율로 할인 금액과 최종 결제 금액을 계산합니다. 반올림 기준과 연속 할인 계산 방법도 설명합니다.",
    short: "할인율로 할인 금액과 최종 가격 계산",
    related: ["percent", "unit-price", "dutch-pay"]
  },
  {
    slug: "percent",
    title: "퍼센트 계산기",
    seoTitle: "퍼센트 계산기 - 비율·증감률·퍼센트 증가 감소",
    category: "math",
    description: "A의 B% 구하기, 비율, 증가율·감소율, 증감 적용까지 네 가지 퍼센트 계산을 한 곳에서 하고 계산식을 확인하세요.",
    short: "비율, 증감률, 퍼센트 적용 계산",
    related: ["discount", "unit-price", "bmi", "average"]
  },
  {
    slug: "age",
    title: "만 나이 계산기",
    seoTitle: "만 나이 계산기 - 생년월일로 만 나이·연 나이 계산",
    category: "date",
    description: "생년월일과 기준일로 만 나이, 연 나이, 세는 나이와 다음 생일까지 남은 일수를 계산합니다. 2월 29일생 기준도 안내합니다.",
    short: "만 나이·연 나이·세는 나이 계산",
    related: ["dday", "anniversary", "bmi"],
    review: {
      lastReviewed: "2026-12-15",
      nextReview: "2027-12-15",
      topics: "민법·행정기본법의 만 나이 원칙과 병역법·청소년보호법 등 예외 규정 안내"
    }
  },
  {
    slug: "dday",
    title: "D-Day·날짜 차이 계산기",
    seoTitle: "디데이 계산기 - D-Day·날짜 차이·남은 일수 계산",
    category: "date",
    description: "목표일까지 남은 D-Day와 두 날짜 사이의 일수·주·개월 차이를 계산합니다. 시작일 포함 여부를 선택할 수 있습니다.",
    short: "D-Day와 두 날짜 사이의 기간 계산",
    related: ["anniversary", "age", "time"]
  },
  {
    slug: "anniversary",
    title: "기념일 계산기 (100일·1000일)",
    seoTitle: "기념일 계산기 - 100일·200일·1000일 날짜 계산",
    category: "date",
    description: "시작일로부터 100일, 200일, 1000일 등 기념일 날짜와 요일을 계산합니다. 첫날을 1일로 세는 방식과 0일로 세는 방식을 고를 수 있습니다.",
    short: "100일·1000일 등 N일째 날짜 계산",
    related: ["dday", "age", "dutch-pay"]
  },
  {
    slug: "time",
    title: "시간 계산기 (시간 합산·근무시간)",
    seoTitle: "시간 계산기 - 시간 합산·근무시간·휴게시간 계산",
    category: "date",
    description: "여러 시간을 더하는 시간 합산과 출근·퇴근 시각으로 실제 근무시간을 계산합니다. 자정을 넘기는 근무와 휴게시간도 반영합니다.",
    short: "시간 합산과 출퇴근 근무시간 계산",
    related: ["dday", "average", "calculator"]
  },
  {
    slug: "area",
    title: "평수·제곱미터 환산기",
    seoTitle: "평수 계산기 - 평↔제곱미터(㎡) 변환",
    category: "home",
    description: "평과 제곱미터(㎡)를 서로 환산합니다. 1평 = 400/121㎡ 기준이며 전용면적·공급면적 차이와 자주 쓰는 면적 환산표도 제공합니다.",
    short: "평과 ㎡ 상호 환산",
    related: ["unit-converter", "percent", "unit-price"]
  },
  {
    slug: "text-bytes",
    title: "글자 수·바이트 계산기",
    seoTitle: "글자 수 세기 - 글자 수·바이트 계산기",
    category: "text",
    description: "텍스트의 글자 수(공백 포함·제외), 줄 수, UTF-8 바이트, 한글 2바이트 방식 바이트를 입력 즉시 계산합니다. 입력한 글은 서버로 전송되지 않습니다.",
    short: "글자 수, 줄 수, 바이트 수 계산",
    related: ["average", "gpa", "dday"]
  },
  {
    slug: "dutch-pay",
    title: "더치페이·N분의 1 계산기",
    seoTitle: "더치페이 계산기 - N분의 1 정산·N빵 계산",
    category: "life",
    description: "총금액과 인원으로 1인당 금액을 계산합니다. 1원부터 1,000원 단위까지 올림하거나 내림하고, 남는 돈과 모자란 돈도 알려줍니다.",
    short: "N분의 1 정산, 올림·내림 단위 선택",
    related: ["discount", "unit-price", "anniversary"]
  },
  {
    slug: "gpa",
    title: "학점 평균(GPA) 계산기",
    seoTitle: "학점 계산기 - 평점평균 GPA 4.5·4.3 만점",
    category: "study",
    description: "과목별 학점과 성적으로 평점평균을 계산합니다. 4.5 만점과 4.3 만점 기준을 지원하고 P/NP 과목은 평균에서 제외합니다.",
    short: "4.5·4.3 만점 평점평균 계산",
    related: ["average", "percent", "text-bytes"]
  },
  {
    slug: "unit-price",
    title: "단위당 가격 비교 계산기",
    seoTitle: "단위당 가격 계산기 - 100g당 가격 비교·최저가 계산",
    category: "life",
    description: "용량이 다른 상품의 100g당·100ml당·1개당 가격을 계산해 어느 쪽이 더 저렴한지 비교합니다. g, kg, ml, L, 개 단위를 지원합니다.",
    short: "100g·100ml·1개당 가격으로 최저가 비교",
    related: ["discount", "percent", "dutch-pay", "unit-converter"]
  },
  {
    slug: "bmi",
    title: "BMI(체질량지수) 계산기",
    seoTitle: "BMI 계산기 - 체질량지수·비만도 계산(한국 기준)",
    category: "health",
    description: "키와 몸무게로 BMI를 계산하고 대한비만학회 기준으로 분류합니다. 같은 키에서의 정상 체중 범위와 BMI의 한계도 설명합니다.",
    short: "BMI와 한국 기준 비만도 분류",
    related: ["percent", "age", "unit-converter"],
    review: {
      lastReviewed: "2026-12-15",
      nextReview: "2027-12-15",
      topics: "대한비만학회 성인 BMI 분류 기준과 WHO 기준 비교 설명"
    }
  },
  {
    slug: "calculator",
    title: "온라인 계산기 (사칙연산)",
    seoTitle: "계산기 - 사칙연산·괄호·거듭제곱 온라인 계산기",
    category: "tools",
    description: "덧셈, 뺄셈, 곱셈, 나눗셈, 괄호, 거듭제곱을 한 줄 식으로 계산하는 온라인 계산기입니다. 0.1+0.2 같은 흔한 소수 오차도 바로잡아 보여줍니다.",
    short: "식을 입력해 사칙연산·괄호·거듭제곱 계산",
    related: ["percent", "average", "unit-converter", "time"]
  },
  {
    slug: "unit-converter",
    title: "단위 변환기 (길이·무게·온도·부피·넓이·속도)",
    seoTitle: "단위 변환기 - 길이·무게·온도·부피·넓이·속도 변환",
    category: "tools",
    description: "cm와 인치, kg과 파운드, 섭씨와 화씨, 리터와 갤런, 평과 ㎡ 등 길이·무게·온도·부피·넓이·속도 단위를 정확한 환산 비율로 변환합니다.",
    short: "길이·무게·온도·부피·넓이·속도 변환",
    related: ["area", "bmi", "unit-price", "calculator"],
    review: {
      lastReviewed: "2026-12-15",
      nextReview: "2027-12-15",
      topics: "법정단위 안내와 환산값 출처(국가기술표준원 링크) 유효 여부"
    }
  },
  {
    slug: "interest",
    title: "예금·적금 이자 계산기",
    seoTitle: "예금 적금 이자 계산기 - 단리·월복리·세후 이자",
    category: "finance",
    description: "예금과 적금의 만기 이자를 단리·월복리로 계산하고 이자소득세를 뺀 세후 금액도 보여줍니다. 계산 공식과 가정을 함께 설명합니다.",
    short: "예금·적금 만기 이자와 세후 금액",
    related: ["loan", "percent", "calculator"],
    review: {
      lastReviewed: "2026-12-15",
      nextReview: "2027-06-15",
      topics: "이자소득 원천징수세율 15.4%(소득세 14% + 지방소득세 1.4%)와 금융소득종합과세 안내"
    }
  },
  {
    slug: "loan",
    title: "대출 상환 계산기 (원리금균등·원금균등·만기일시)",
    seoTitle: "대출 이자 계산기 - 원리금균등·원금균등·만기일시 상환",
    category: "finance",
    description: "대출금액, 연이율, 기간으로 원리금균등·원금균등·만기일시 상환 방식별 월 상환액과 총이자를 계산하고 회차별 상환표를 보여줍니다.",
    short: "월 상환액, 총이자, 상환표 계산",
    related: ["interest", "percent", "calculator"]
  },
  {
    slug: "average",
    title: "평균·통계 계산기",
    seoTitle: "평균 계산기 - 평균·중앙값·최빈값·표준편차",
    category: "math",
    description: "숫자 목록의 합계, 평균, 중앙값, 최빈값, 최솟값, 최댓값, 범위, 표준편차를 한 번에 계산합니다. 모표준편차와 표본표준편차를 모두 보여줍니다.",
    short: "합계·평균·중앙값·최빈값·표준편차",
    related: ["gpa", "percent", "time", "calculator"]
  }
];

export function getCalculator(slug) {
  return calculators.find((item) => item.slug === slug);
}

export function calculatorPath(slug) {
  return `/calculators/${slug}/`;
}

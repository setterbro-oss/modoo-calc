export const CATEGORIES = {
  life: "생활·쇼핑",
  math: "수학",
  date: "날짜·나이",
  health: "건강",
  home: "주거",
  study: "학업",
  text: "글쓰기"
};

// One entry per calculator page: src/pages/calculators/<slug>.astro
export const calculators = [
  {
    slug: "discount",
    title: "할인 가격 계산기",
    category: "life",
    description: "상품 가격과 할인율로 할인 금액과 최종 결제 금액을 계산합니다. 반올림 기준과 연속 할인 계산 방법도 설명합니다.",
    short: "할인율로 할인 금액과 최종 가격 계산",
    related: ["percent", "unit-price", "dutch-pay"]
  },
  {
    slug: "percent",
    title: "퍼센트 계산기",
    category: "math",
    description: "A의 B% 구하기, 비율, 증가율·감소율, 증감 적용까지 네 가지 퍼센트 계산을 한 곳에서 하고 계산식을 확인하세요.",
    short: "비율, 증감률, 퍼센트 적용 계산",
    related: ["discount", "unit-price", "bmi", "area"]
  },
  {
    slug: "age",
    title: "만 나이 계산기",
    category: "date",
    description: "생년월일과 기준일로 만 나이, 연 나이, 세는 나이와 다음 생일까지 남은 일수를 계산합니다. 2월 29일생 기준도 안내합니다.",
    short: "만 나이·연 나이·세는 나이 계산",
    related: ["dday", "anniversary", "bmi"]
  },
  {
    slug: "dday",
    title: "D-Day·날짜 차이 계산기",
    category: "date",
    description: "목표일까지 남은 D-Day와 두 날짜 사이의 일수·주·개월 차이를 계산합니다. 시작일 포함 여부를 선택할 수 있습니다.",
    short: "D-Day와 두 날짜 사이의 기간 계산",
    related: ["anniversary", "age", "percent"]
  },
  {
    slug: "anniversary",
    title: "기념일 계산기 (100일·1000일)",
    category: "date",
    description: "시작일로부터 100일, 200일, 1000일 등 기념일 날짜와 요일을 계산합니다. 첫날을 1일로 세는 방식과 0일로 세는 방식을 고를 수 있습니다.",
    short: "100일·1000일 등 N일째 날짜 계산",
    related: ["dday", "age", "dutch-pay"]
  },
  {
    slug: "area",
    title: "평수·제곱미터 환산기",
    category: "home",
    description: "평과 제곱미터(㎡)를 서로 환산합니다. 1평 = 400/121㎡ 기준이며 전용면적·공급면적 차이와 자주 쓰는 면적 환산표도 제공합니다.",
    short: "평과 ㎡ 상호 환산",
    related: ["percent", "unit-price", "discount"]
  },
  {
    slug: "text-bytes",
    title: "글자 수·바이트 계산기",
    category: "text",
    description: "텍스트의 글자 수(공백 포함·제외), 줄 수, UTF-8 바이트, 한글 2바이트 방식 바이트를 입력 즉시 계산합니다. 입력한 글은 서버로 전송되지 않습니다.",
    short: "글자 수, 줄 수, 바이트 수 계산",
    related: ["percent", "gpa", "dday"]
  },
  {
    slug: "dutch-pay",
    title: "더치페이·N분의 1 계산기",
    category: "life",
    description: "총금액과 인원으로 1인당 금액을 계산합니다. 1원부터 1,000원 단위까지 올림하거나 내림하고, 남는 돈과 모자란 돈도 알려줍니다.",
    short: "N분의 1 정산, 올림·내림 단위 선택",
    related: ["discount", "unit-price", "anniversary"]
  },
  {
    slug: "gpa",
    title: "학점 평균(GPA) 계산기",
    category: "study",
    description: "과목별 학점과 성적으로 평점평균을 계산합니다. 4.5 만점과 4.3 만점 기준을 지원하고 P/NP 과목은 평균에서 제외합니다.",
    short: "4.5·4.3 만점 평점평균 계산",
    related: ["percent", "text-bytes", "bmi"]
  },
  {
    slug: "unit-price",
    title: "단위당 가격 비교 계산기",
    category: "life",
    description: "용량이 다른 상품의 100g당·100ml당·1개당 가격을 계산해 어느 쪽이 더 저렴한지 비교합니다. g, kg, ml, L, 개 단위를 지원합니다.",
    short: "100g·100ml·1개당 가격으로 최저가 비교",
    related: ["discount", "percent", "dutch-pay"]
  },
  {
    slug: "bmi",
    title: "BMI(체질량지수) 계산기",
    category: "health",
    description: "키와 몸무게로 BMI를 계산하고 대한비만학회 기준으로 분류합니다. 같은 키에서의 정상 체중 범위와 BMI의 한계도 설명합니다.",
    short: "BMI와 한국 기준 비만도 분류",
    related: ["percent", "age", "gpa"]
  }
];

export function getCalculator(slug) {
  return calculators.find((item) => item.slug === slug);
}

export function calculatorPath(slug) {
  return `/calculators/${slug}/`;
}

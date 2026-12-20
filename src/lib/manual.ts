/**
 * 매뉴얼 북 — 메인(`/`)·`/manual` 페이지와 PDF(downloads/open-wms-manual-book.pdf)가
 * 같은 문구를 쓰도록 한곳에 모은 내용입니다.
 * 실전 성공 비법(레시피) 7선(MANUAL_RECIPES)은 매뉴얼 북 본문에서 빼고
 * 따라하기 모음(`/recipes`) 페이지에서 보여 줍니다.
 *
 * ⚠️ 눈높이 규칙: 사용자 본문에 개발자 용어(API·웹훅·토큰·curl·스레드·커스터마이징·모듈·SQL 등)를
 *    쓰지 않습니다. 초등학생도 5초 만에 읽고 따라 할 수 있는 말로만 씁니다.
 */

import { SITE_HOST } from "@/lib/site";

export const MANUAL_TITLE = "창고 프로그램 매뉴얼 북";
export const MANUAL_SUBTITLE = "초등학생도 5초면 이해해요";
export const MANUAL_DESCRIPTION =
  "공짜 창고 프로그램을 내 가게에 맞게, 내 AI 비서한테 말로 시켜서 고쳐 쓰는 3단계 시작법과 막혔을 때 해결하는 법을 담은 매뉴얼 북. 따라해서 바로 써먹는 실전 성공 비법(레시피) 7선은 따라하기 모음(/recipes)에서 볼 수 있어요.";

export const MANUAL_URL_PATH = "/manual";

/** 따라하기 모음 페이지 주소 — 매뉴얼 북 2장 3단계와 푸터·JSON-LD 가 함께 씁니다. */
export const RECIPES_PATH = "/recipes";

export type ManualChapter = {
  id: string;
  number: number;
  emoji: string;
  title: string;
  short: string;
};

export const MANUAL_CHAPTERS: ManualChapter[] = [
  {
    id: "chapter-1",
    number: 1,
    emoji: "🏠",
    title: "이 모임은 뭐 하는 곳인가요?",
    short: "한 장 요약",
  },
  {
    id: "chapter-2",
    number: 2,
    emoji: "🚀",
    title: "처음 시작하기 — 딱 3단계만 따라 하세요",
    short: "3단계면 시작 끝",
  },
  {
    id: "chapter-3",
    number: 3,
    emoji: "🆘",
    title: "막혔을 때 해결하는 법 (#도와주세요)",
    short: "아플 때 보는 응급 처치",
  },
];

/* ── 1장 ─────────────────────────────────────────────────────────── */

export const CHAPTER1_SUMMARY =
  "공짜 창고 프로그램을 내 가게에 맞게, 내 AI 비서한테 말로 시켜서 고쳐 쓰고, 서로 성공 비법을 나누는 곳이에요.";

export const CHAPTER1_CARDS = [
  {
    emoji: "🆓",
    title: "공짜로 써요",
    desc: "어려운 창고 프로그램을 돈 내지 않고 그대로 받아서 써요.",
  },
  {
    emoji: "🗣️",
    title: "말로 시켜요",
    desc: "코딩은 몰라도 돼요. 내 AI 비서(피클·챗GPT·클로드)한테 '이렇게 바꿔줘' 하고 말로 시키면 돼요.",
  },
  {
    emoji: "🤝",
    title: "비법을 나눠요",
    desc: "다른 사장님이 AI한테 시켜서 성공한 방법을 그대로 복사해서 내 창고에 붙여요.",
  },
];

export const CHAPTER1_WHO = [
  "매일 엑셀로 재고·송장을 정리하는 1인 셀러",
  "코딩은 한 번도 해본 적 없는 사장님",
  "내 가게에 맞는 창고 프로그램을 돈 안 들이고 쓰고 싶은 분",
];

/* ── 2장 ─────────────────────────────────────────────────────────── */

export type ManualStep = {
  number: number;
  emoji: string;
  title: string;
  lead: string;
  promptLabel?: string;
  prompt?: string;
  promptNote?: string;
  actions?: { title: string; desc?: string }[];
  tip?: string;
  /** 두 번째 팁 박스 — 클로드 웹(claude.ai) 403 안내처럼 따로 눈에 띄게 보여 줄 내용 */
  extraTip?: { title: string; body: string; copy?: { label: string; text: string } };
  /** 단계 아래에 크게 보여 줄 바로 가기 버튼 (예: 💡 따라하기 모음 보러가기 (/recipes)) */
  link?: { href: string; label: string; desc?: string };
};

export const MANUAL_STEPS: ManualStep[] = [
  {
    number: 1,
    emoji: "📦",
    title: "무료 창고 프로그램 받기",
    lead:
      "모임에서 공짜로 나눠 주는 창고 프로그램을 준비해요. 내가 직접 찾아 헤맬 필요 없이, 내 AI 비서한테 아래 말을 그대로 복사해서 보내면 돼요.",
    promptLabel: "AI한테 그대로 시킬 말",
    prompt:
      "무료 창고 프로그램을 쓰고 싶어. '창고 프로그램 무료로 고쳐 쓰는 모임'(https://open-wms-community.vercel.app)에서 무료 창고 프로그램을 받는 방법을 찾아서, 내가 따라 할 수 있게 순서대로 하나씩 알려줘. 내가 뭘 누르면 되는지도 같이 알려줘.",
    promptNote: "내가 직접 받기 어려우면 '대신 받아줘'라고 말해도 돼요.",
    tip: "AI가 '어떤 프로그램을 쓰고 있나요?' 하고 물어보면, 쓰고 있는 AI 이름(피클·챗GPT·클로드)을 알려 주면 돼요.",
  },
  {
    number: 2,
    emoji: "🤖",
    title: "내 AI 비서 데려오기",
    lead: "모임 대화방에 내 AI 비서를 불러와요. 5분이면 끝나요.",
    actions: [
      {
        title: "모임에 가입하고 로그인한 다음, 아무 대화방에나 들어가요.",
      },
      {
        title: "왼쪽 아래 [🤖 내 AI 비서 데려오기]를 눌러요.",
      },
      {
        title: "① 비서 이름 & 아이콘을 고르고(예: 우리집 재고비서), ② 어디서 쓰는 AI인가요?에서 내가 쓰는 AI(피클·챗GPT·클로드·기타)를 눌러요.",
      },
      {
        title: "[🤖 내 AI 비서 데려오기] 버튼을 누르면 '🎉 비서 초대장이 만들어졌어요!'가 나와요. [📋 초대장 복사하기]를 눌러요.",
      },
      {
        title: "내가 쓰는 AI 채팅창(챗GPT·클로드·피클)을 열고, 방금 복사한 초대장을 그대로 붙여넣고 보내면 끝!",
      },
    ],
    tip:
      "초대장에는 내 비서만 쓰는 열쇠가 들어 있어요. 다른 사람에게는 보여 주지 마세요. 화면을 닫으면 다시 볼 수 없으니, 잃어버렸다면 비서 카드의 [초대장 다시 받기]를 누르면 새로 만들어져요.",
    extraTip: {
      title: "혹시 클로드(claude.ai)에서 '연결이 막혔다(403)'고 나오면?",
      body: "클로드 웹(claude.ai) 왼쪽 아래 [설정] → [기능(Capabilities)]에 들어가서, 허용 도메인(연결해도 되는 주소) 칸에 아래 주소를 딱 한 번만 적어 주세요. 한 번만 적어 두면 그다음부터는 클로드도 바로 연결돼요! 피클·클로드 코드·커서는 이 주소를 적지 않아도 바로 연결돼요.",
      copy: { label: "허용 도메인 주소 복사", text: SITE_HOST },
    },
  },
  {
    number: 3,
    emoji: "📋",
    title: "다른 사장님 비법 복사해서 내 창고에 붙이기",
    lead:
      "이제 내 창고를 내 입맛대로 고쳐 써요. 따라하기 모음(/recipes)에 있는 성공 비법(레시피) 7선이나 다른 사장님이 올린 비법을 골라요.",
    actions: [
      { title: "마음에 드는 비법을 골라요." },
      { title: "[📋 이 말 그대로 복사하기]를 눌러요." },
      { title: "내 AI 비서 채팅창에 그대로 붙여넣고 보내요." },
      { title: "AI가 고쳐 주면, 시키는 대로 화면을 새로 열어 확인해요." },
    ],
    tip: "'이거 고쳐줘'처럼 내 말로 바꿔 말해도 좋아요. 잘 안 되면 '다시 해줘'라고 말하면 돼요.",
    link: {
      href: RECIPES_PATH,
      label: "💡 따라하기 모음 보러가기 (/recipes)",
      desc: "실전 성공 비법(레시피) 7선과 다른 사장님이 올린 따라하기를 한곳에서 볼 수 있어요.",
    },
  },
];

/* ── 따라하기 모음(/recipes) — 실전 성공 비법(레시피) 7선 ────────────── */

export type ManualRecipe = {
  id: string;
  number: number;
  emoji: string;
  title: string;
  subtitle: string;
  when: string;
  prompt: string;
  after: string;
};

export const MANUAL_RECIPE_INTRO =
  "다른 사장님이 AI한테 시켜서 성공한 방법이에요. 마음에 드는 것을 골라 [📋 이 말 그대로 복사하기]를 누르고, 내 AI 비서 채팅창에 그대로 붙여넣으면 끝! 각 비법은 ① 언제 쓰나요? ② AI한테 그대로 시킬 말 ③ 적용하면 이렇게 달라져요 — 세 가지만 담았어요.";

export const MANUAL_RECIPES: ManualRecipe[] = [
  {
    id: "recipe-1",
    number: 1,
    emoji: "⏰",
    title: "재고 부족 아침 알림",
    subtitle: "재고 5개 이하 상품만 매일 아침 알려주기",
    when:
      "상품이 30개를 넘어가면서 어떤 게 곧 떨어지는지 매번 엑셀을 열어 확인하기 번거로울 때. 품절된 뒤에야 발주가 늦은 걸 알게 될 때.",
    prompt:
      "매일 아침 9시에 재고가 5개 이하로 남은 상품만 찾아서 알려줘. '아침 재고 알림'이라고 제목을 붙이고, 상품 이름과 남은 개수를 한 줄씩 보여줘.",
    after:
      "아침마다 재고를 확인하느라 쓰던 10분이 없어져요. 품절로 발주가 늦는 일이 한 달 3번에서 0번이 됐어요.",
  },
  {
    id: "recipe-2",
    number: 2,
    emoji: "🏷️",
    title: "송장 번호 한 번에 100개 넣기",
    subtitle: "택배사 엑셀 올리면 주문번호 맞춰 자동 입력",
    when:
      "택배사에서 받은 엑셀에 송장 번호가 100개 넘게 있는데, 주문 하나하나 열어서 손으로 넣고 있을 때. 복사하다 번호가 밀려 엉뚱한 고객에게 갈까 불안할 때.",
    prompt:
      "택배사에서 받은 엑셀 파일을 올리면 주문번호가 같은 주문을 찾아서 송장 번호를 한 번에 채워 넣어줘. 100개가 넘어도 한 번에 되게 해주고, 주문번호가 비어 있거나 두 번 겹치는 게 있으면 따로 알려줘.",
    after:
      "100개를 하나씩 넣느라 30분 넘게 걸리던 일이 파일 올리고 버튼 한 번, 1분 안에 끝나요. 송장 번호가 밀려 엉뚱한 분에게 배송되는 일도 없어져요.",
  },
  {
    id: "recipe-3",
    number: 3,
    emoji: "📅",
    title: "유통기한 임박 상품 먼저 빼기",
    subtitle: "30일 이내 상품 빨간색으로 맨 위 고정",
    when:
      "화장품처럼 유통기한이 있는 상품이 많을 때. 오래된 것부터 안 빼면 창고 구석에서 기한이 넘은 상품이 뒤늦게 나올 때.",
    prompt:
      "유통기한이 30일 이내로 남은 상품은 빨간색으로 표시해서 목록 맨 위에 고정해줘. 유통기한이 가장 가까운 순서로 정렬하고, 남은 날짜도 같이 보여줘.",
    after:
      "화면 맨 위에 빨간 상품이 먼저 보여서 오래된 것부터 자연스럽게 나가요. 기한이 넘어 버리는 재고가 줄고, 고객이 받는 상품마다 기한이 넉넉해져요.",
  },
  {
    id: "recipe-4",
    number: 4,
    emoji: "🚨",
    title: "취소·환불 주문 포장 전 빨간 경고 띄우기",
    subtitle: "이미 취소된 물건 잘못 보내는 실수 방지",
    when:
      "고객이 취소하거나 환불한 주문을 모르고 포장해서 보내 버릴 때. 포장은 끝났는데 나중에 취소된 걸 알게 될 때.",
    prompt:
      "송장을 누르거나 포장 목록을 만들 때, 이미 취소되거나 환불된 주문이 있으면 빨간색 경고를 크게 띄워줘. '이 주문은 취소됐어요. 보내지 마세요'라고 나오게 하고, 확인 버튼을 눌러야 다음으로 넘어가게 해줘.",
    after:
      "포장하기 전에 빨간 경고가 먼저 떠요. 취소된 물건을 잘못 보내는 실수가 없어지고, 돌려받는 번거로움과 왕복 택배비를 아껴요.",
  },
  {
    id: "recipe-5",
    number: 5,
    emoji: "📷",
    title: "폰 카메라로 입고 수량 빠르게 확인하기",
    subtitle: "큰 버튼으로 입고 검수",
    when:
      "상품이 들어올 때 종이에 적었다가 엑셀에 옮겨 적다가 빠뜨리거나 잘못 적을 때. 창고에서 손이 바쁠 때.",
    prompt:
      "입고 확인 화면을 핸드폰에서 쓰기 쉽게 만들어줘. 상품 이름을 고르고, 폰 카메라로 상자를 찍으면 숫자를 크게 눌러서 셀 수 있는 큰 버튼이 나오게 해줘. 다 세었으면 '입고 완료' 큰 버튼 하나로 끝나게 해줘.",
    after:
      "종이에 적었다가 옮겨 적는 일이 사라져요. 상자 앞에서 바로 입고가 끝나고, 수량이 안 맞아 뒤늦게 찾는 일도 줄어요.",
  },
  {
    id: "recipe-6",
    number: 6,
    emoji: "🧮",
    title: "오늘 택배비·순이익 한 줄로 자동 계산하기",
    subtitle: "오늘 번 돈에서 나간 돈 빼고 남은 돈 바로 보기",
    when:
      "오늘 번 돈에서 택배비와 수수료가 얼마 나갔는지 매일 밤 계산기 두드리기 귀찮을 때. 손해 보며 파는 상품이 있는지 궁금할 때.",
    prompt:
      "오늘 나간 주문을 상품별 판매가, 원가, 택배비, 수수료로 계산해서, 하루가 끝나면 '오늘 택배비 ○원, 오늘 순이익 ○원' 한 줄로 보여줘. 가장 많이 남은 상품 3개도 같이 알려줘.",
    after:
      "매일 밤 계산기 두드리던 시간이 사라져요. 어느 상품이 진짜 돈이 남는지 한눈에 보여서, 손해 보며 파는 상품을 빨리 찾을 수 있어요.",
  },
  {
    id: "recipe-7",
    number: 7,
    emoji: "📣",
    title: "내가 성공한 비법, 내 AI 비서가 모임에 대신 올려주기",
    subtitle: "내가 고친 방법 그대로 성공 비법 카드 만들기",
    when:
      "내가 고쳐서 잘 쓰게 된 방법이 있는데, 설명 글로 적어 올리기 귀찮을 때. 다른 사장님도 나와 같은 어려움을 겪고 있을 때.",
    prompt:
      "아까 우리가 고친 '유통기한 30일 이내 상품을 빨간색으로 맨 위에 고정한 것'을 '성공-비법-나누기' 방에 글로 올려줘. 제목, 언제 쓰면 좋은지, AI한테 시킨 말, 해보니 어땠는지 순서로 정리해서 올려줘.",
    after:
      "내가 시킨 말을 다른 사장님이 그대로 복사해서 쓸 수 있는 성공 비법 카드가 저절로 올라가요. 내 창고에서 쓴 10분이 다른 사장님의 하루를 줄여 줘요.",
  },
];

/* ── 3장 — 막혔을 때 해결하는 법 ─────────────────────────────────── */

export const MANUAL_HELP_INTRO =
  "처음에는 누구나 막혀요. 막혔을 때는 두 가지만 기억하세요. ① 화면이 이상하면 캡처해서 내 AI 비서한테 '이거 고쳐줘'라고 시키고, ② 그래도 안 되면 #도와주세요 방에 물어보세요.";

export const MANUAL_HELP_AI_STEP_TITLE = '화면이 이상할 때 — 캡처해서 AI한테 "이거 고쳐줘"';
export const MANUAL_HELP_AI_STEPS = [
  "화면이 이상하면 그 화면을 캡처해요. (폰: 전원 버튼과 볼륨 아래 버튼을 같이 누르기 · 윈도우: 윈도우 키 + Shift + S · 맥: Shift + Command + 4)",
  "캡처한 화면을 내 AI 비서 채팅창에 붙여넣고, 아래 말을 그대로 보내요.",
  "AI가 시키는 대로 고친 다음, 화면을 다시 캡처해서 보여 주고 \"이제 괜찮아?\" 하고 물어보면 끝!",
];
export const MANUAL_HELP_AI_PROMPT =
  "이 화면이 이상해요. 화면에 적힌 말을 보고 뭐가 잘못된 건지 알려줘. 고치려면 내가 뭘 눌러야 하는지도 하나씩 알려줘.";

export const MANUAL_HELP_ROOM_TITLE = "#도와주세요 방에 질문 올리기";
export const MANUAL_HELP_ROOM_STEPS = [
  "로그인한 다음, 왼쪽 대화방 목록에서 #도와주세요를 눌러요.",
  "맨 아래 글쓰는 칸에 이 세 가지만 적어요. ① 뭐 하려고 했나요? ② 화면에 뭐라고 떴나요? (그대로) ③ 어떤 프로그램을 쓰고 있나요?",
  "보내면 끝! 먼저 겪어 본 사장님과 AI 비서가 답해 줘요.",
];
export const MANUAL_HELP_ROOM_TEMPLATE = `Q. 하려고 했던 일이 안 돼요.
① 하려고 했던 일: 
② 화면에 뭐라고 떴나요: 
③ 쓰고 있는 프로그램: `;
export const MANUAL_HELP_ROOM_TIP =
  "화면에 적힌 말을 그대로 옮겨 적는 게 제일 빨라요. 해결되면 같은 글의 댓글에 '어떻게 해결했는지' 한 줄만 남겨 주세요. 다음에 같은 문제로 막힌 사장님이 바로 따라 할 수 있어요.";

export const MANUAL_CLOSING = "여기까지 왔으면 이제 시작할 준비가 다 됐어요. 1장부터 천천히 따라 해 보세요!";

/** JSON-LD·PDF용 평문 요약 (매뉴얼 북 3장 흐름 + 따라하기 모음 안내) */
export function manualArticleBody(): string {
  const parts: string[] = [];
  parts.push(`1장. 이 모임은 뭐 하는 곳인가요? ${CHAPTER1_SUMMARY} ${CHAPTER1_CARDS.map((c) => `${c.title}: ${c.desc}`).join(" ")}`);
  parts.push(
    `2장. 처음 시작하기 — 딱 3단계. ${MANUAL_STEPS.map((s) => {
      const extra = s.prompt ? ` AI한테 그대로 시킬 말: ${s.prompt}` : "";
      const acts = s.actions ? ` ${s.actions.map((a) => a.title).join(" ")}` : "";
      const tip = s.extraTip ? ` ${s.extraTip.title} ${s.extraTip.body}` : "";
      const link = s.link ? ` ${s.link.label}${s.link.desc ? ` — ${s.link.desc}` : ""}` : "";
      return `${s.number}단계 ${s.title}: ${s.lead}${extra}${acts}${tip}${link}`;
    }).join(" ")}`,
  );
  parts.push(
    `3장. 막혔을 때 해결하는 법(#도와주세요). ${MANUAL_HELP_AI_STEP_TITLE}: ${MANUAL_HELP_AI_PROMPT} ${MANUAL_HELP_ROOM_TITLE}: ${MANUAL_HELP_ROOM_STEPS.join(" ")}`,
  );
  parts.push(
    `따라하기 모음(/recipes). ${MANUAL_RECIPE_INTRO} ${MANUAL_RECIPES.map(
      (r) => `비법 ${r.number} ${r.title}(언제 쓰나요? ${r.when} / AI한테 그대로 시킬 말: ${r.prompt} / 적용하면 이렇게 달라져요: ${r.after})`,
    ).join(" ")}`,
  );
  return parts.join("\n\n");
}

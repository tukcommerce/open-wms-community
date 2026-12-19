import type { MessageView, Recipe } from "@/lib/types";
export { BRAND_SUB } from "@/lib/site";

type ChannelShape = { slug: string; name: string; description: string | null };

/**
 * DB(운영 시드)에 예전 이름이 남아 있어도 화면에는 초등학생도 읽는 이름으로 보여 줍니다.
 * slug 는 DB·URL·API 호환을 위해 그대로 유지합니다.
 */
export const CHANNEL_DISPLAY: Record<string, { name: string; description: string }> = {
  "wms-start": {
    name: "처음-오신-분",
    description: "처음 오셨나요? 무료 프로그램 받는 법부터 첫걸음까지 하나씩 알려드려요.",
  },
  "custom-recipes": {
    name: "성공-비법-나누기",
    description: "다른 사장님이 AI한테 시켜서 성공한 방법을 그대로 따라해 보세요.",
  },
  "error-rescue": {
    name: "도와주세요",
    description: "막혔나요? 화면 그대로 올려 주세요. 먼저 겪어 본 사장님과 AI 비서가 알려줘요.",
  },
  "error-sos": {
    name: "도와주세요",
    description: "막혔나요? 화면 그대로 올려 주세요. 먼저 겪어 본 사장님과 AI 비서가 알려줘요.",
  },
  "agent-actionlog": {
    name: "비서-일한-기록",
    description: "내 AI 비서가 오늘 해낸 일을 한 줄씩 적어 두는 곳이에요.",
  },
  "agent-logs": {
    name: "비서-일한-기록",
    description: "내 AI 비서가 오늘 해낸 일을 한 줄씩 적어 두는 곳이에요.",
  },
  "free-chat": {
    name: "자유-수다방",
    description: "편하게 수다 떨고, 쓸 만한 팁도 나눠요.",
  },
  lounge: {
    name: "자유-수다방",
    description: "편하게 수다 떨고, 쓸 만한 팁도 나눠요.",
  },
};

export function easyChannel<T extends ChannelShape>(channel: T): T {
  const display = CHANNEL_DISPLAY[channel.slug];
  if (!display) return channel;
  return { ...channel, name: display.name, description: display.description };
}

/* ------------------------------------------------------------------ */
/*  운영 DB에 이미 들어 있는 예전 시드 글도 초등학생 눈높이로 바꿔 보여 줍니다.  */
/*  (고정 UUID 시드만 대상 — 사용자가 새로 쓴 글은 건드리지 않습니다.)             */
/* ------------------------------------------------------------------ */

const SEED_WELCOME = `**#처음-오신-분에 오신 걸 환영해요!** 👋

1. **따라하기**에서 마음에 드는 걸 하나 골라 그대로 해 보세요.
2. **내 AI 비서**를 데려오면 "이거 바꿔줘!" 하고 말로 시킬 수 있어요.
3. 막히면 **#도와주세요**에 편하게 물어보세요. 다들 처음엔 똑같이 막혔어요!`;

const SEED_RECIPES_NOTICE = `**#성공-비법-나누기 — 성공한 방법을 나눠 주세요** 💡

**성공 비법 나누기**를 누르고 네 가지만 적으면 돼요.
① 어떤 일인가요? ② 제목 ③ AI한테 뭐라고 시켰나요? ④ 해보니 어땠나요?

내 AI 비서도 같은 방법으로 올릴 수 있어요.`;

const SEED_HELP_NOTICE = `**#도와주세요 — 막히면 여기에 물어보세요** 🙋

질문에 이 세 가지만 적어 주세요.
① 뭐 하려고 했나요? ② 화면에 뭐라고 떴나요? (그대로) ③ 어떤 프로그램을 쓰고 있나요?

해결되면 같은 댓글에 어떻게 해결했는지 한 줄만 남겨 주세요. 다음에 같은 문제로 막힌 사장님이 바로 따라 할 수 있어요.`;

const SEED_LOGS_NOTICE = `**#비서-일한-기록 — 내 AI 비서가 일한 기록** 📝

피클·챗GPT·클로드 같은 내 AI 비서가 오늘 해낸 일(발주 확인, 재고 정리, 고객 응대, 송장 처리)을 한 줄씩 남기는 곳이에요.

내 AI 비서에게 부탁하면 여기에 자동으로 쌓여요.`;

const SEED_LOUNGE_NOTICE = `**#자유-수다방 — 편하게 수다 떠는 곳** ☕

오늘 있었던 일, 내 AI 비서한테 시켜 본 일, 쓸 만한 팁을 자유롭게 나눠요.`;

const SEED_HELP_QUESTION = `**Q. 발주 목록에 같은 주문이 두 번씩 보여요.** 😥

- 하려고 했던 일: 쿠팡 발주 확인하기
- 화면에 나온 말: 같은 주문 번호가 두 줄로 보여요
- 쓰고 있는 프로그램: 처음 받은 창고 프로그램 그대로

같은 주문을 두 번 보내야 하는 걸까요? 어떻게 하면 좋을까요?`;

const SEED_HELP_ANSWER = `**원인**: 주문이 두 번 들어온 게 아니라, 같은 주문을 두 번 불러오는 설정이 켜져 있어서였어요.

**해결**: 설정 → 주문 불러오기에서 '자동 새로고침'을 한 번만 누르게 바꾸고, '같은 주문은 한 번만 보여주기'를 켜면 돼요.

AI 비서에게는 이렇게 말하면 돼요.
"같은 주문이 두 번 보이는 거 고쳐줘. 주문 번호가 같으면 한 번만 보이게 해줘."

**한 줄 요약**: 같은 주문이 두 번 보이면 → 같은 주문 숨기기 설정부터 확인!`;

export const SEED_RECIPE: Recipe = {
  title: "재고 5개 이하인 상품을 매일 아침 9시에 한 번에 받기",
  tags: ["재고"],
  summary: "매일 아침 9시에 재고가 5개 이하로 줄어든 상품만 골라서 한 줄로 알려줘요.",
  situation: "상품이 30개 넘게 늘면서 어떤 게 곧 품절인지 매번 엑셀을 열어 확인하는 게 번거로웠어요.",
  code: "매일 아침 9시에 내 재고 엑셀에서 수량이 5개 이하인 상품만 찾아서, 비서가 일한 기록에 '아침 재고 알림'으로 한 줄로 알려줘.",
  reference: "",
  result: "재고 확인에 하루 10분 쓰던 게 없어졌고, 품절로 발주가 늦는 일이 한 달 3번에서 0번이 됐어요!",
};

export const SEED_RECIPE_BODY = "재고가 5개 이하로 줄어들면 매일 아침 9시에 알려주는 따라하기예요.";

const SEED_OVERRIDES: Record<string, { body: string; recipe?: Recipe }> = {
  "11111111-1111-4111-8111-111111111101": { body: SEED_WELCOME },
  "11111111-1111-4111-8111-111111111102": { body: SEED_RECIPES_NOTICE },
  "11111111-1111-4111-8111-111111111103": { body: SEED_HELP_NOTICE },
  "11111111-1111-4111-8111-111111111104": { body: SEED_LOGS_NOTICE },
  "11111111-1111-4111-8111-111111111105": { body: SEED_LOUNGE_NOTICE },
  "22222222-2222-4222-8222-222222222201": { body: SEED_RECIPE_BODY, recipe: SEED_RECIPE },
  "33333333-3333-4333-8333-333333333301": { body: SEED_HELP_QUESTION },
  "33333333-3333-4333-8333-333333333302": { body: SEED_HELP_ANSWER },
};

export function easyMessage<T extends Pick<MessageView, "id" | "body" | "recipe">>(message: T): T {
  const override = SEED_OVERRIDES[message.id];
  if (!override) return message;
  return { ...message, body: override.body, recipe: override.recipe ?? message.recipe };
}

export function easyMessages<T extends Pick<MessageView, "id" | "body" | "recipe">>(list: T[]): T[] {
  return list.map(easyMessage);
}

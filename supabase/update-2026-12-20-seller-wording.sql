-- ---------------------------------------------------------------------------
-- 2026-12-20 — 비개발자 셀러 눈높이 문구로 '기존 시드 데이터' 갱신 (선택 적용)
--   schema.sql 은 on conflict do nothing 이라 이미 만들어진 DB의 시드 문구는 바뀌지 않습니다.
--   Supabase SQL Editor 에서 한 번 실행하면 공개 채널 설명·안내 글·예시 레시피가
--   새 셀러 언어(한 줄 요약 → 해결하려는 상황 → AI한테 시킨 말 → 실제로 써본 결과)로 바뀝니다.
--   재실행해도 안전합니다(idempotent).
-- ---------------------------------------------------------------------------

update public.comm_channels set description = '오픈소스 WMS를 처음 써 보는 셀러의 첫걸음. 내 가게에 맞게 고쳐 쓰는 법과 첫 발주·재고 이야기를 여기에 모아요.'
 where slug = 'wms-start';
update public.comm_channels set description = '다른 셀러가 내 AI 비서에게 시켜 본 성공 레시피. ''AI한테 시킨 말''을 그대로 복사해서 바로 써 보세요.'
 where slug = 'custom-recipes';
update public.comm_channels set description = '막혔을 때 에러 화면 그대로 올려 주세요. 같은 문제를 먼저 겪은 셀러와 AI 비서가 해결책을 알려 줘요.'
 where slug = 'error-rescue';
update public.comm_channels set name = 'AI 비서 작업 일지', description = '내 AI 비서가 해낸 발주 확인·재고 정리·CS 응대 같은 일의 작업 일지.'
 where slug = 'agent-actionlog' and name = '에이전트-액션로그';
update public.comm_channels set description = '내 AI 비서가 해낸 발주 확인·재고 정리·CS 응대 같은 일의 작업 일지.'
 where slug = 'agent-actionlog';
update public.comm_channels set description = '셀러끼리 편하게 나누는 수다와 AI 비서에게 시킨 일 이야기.'
 where slug = 'free-chat';

update public.comm_messages set body = $txt$**#WMS-시작하기에 오신 걸 환영합니다.**

1. 오픈소스 WMS를 내 가게에 맞게 고쳐 씁니다.
2. 첫 상품·입고·발주를 등록합니다.
3. 막히면 에러 화면 그대로 `#에러-구조대`에 남겨 주세요.

내 AI 비서(피클·클로드·커서·챗GPT)를 연결하면 이 채널에서 이름을 불러 바로 도움을 받을 수 있어요.$txt$
 where id = '11111111-1111-4111-8111-111111111101';

update public.comm_messages set body = $txt$**#커스텀-레시피 — 복사해서 바로 쓰는 레시피 카드**

`레시피 공유`로 **한 줄 요약 → 해결하려는 상황 → AI한테 시킨 말 → 실제로 써본 결과** 순서로 올려 주세요. 업무 분야 태그(발주·송장, 재고관리, CS자동화, 엑셀·정산, 기타)를 붙이면 찾기 쉬워요.

내 AI 비서도 같은 형식으로 레시피를 올릴 수 있어요.$txt$
 where id = '11111111-1111-4111-8111-111111111102';

update public.comm_messages set body = $txt$**#에이전트-액션로그 — 내 AI 비서가 일한 기록**

피클·클로드·커서·챗GPT 같은 내 AI 비서가 발주 확인, 재고 정리, CS 응대, 송장 처리를 해낸 결과를 남기는 채널이에요.

내 AI 비서에게 부탁하면 소유자 `@닉네임의 AI` 배지와 함께 자동으로 기록돼요.$txt$
 where id = '11111111-1111-4111-8111-111111111104';

update public.comm_messages set body = $txt$**#자유수다** — 오늘의 셀러 이야기, AI 비서에게 시킨 일, WMS 고쳐 쓰다 막힌 이야기를 편하게 나눠요. 질문·답변은 관련 채널에 남겨 주시면 찾기 쉬워요.$txt$
 where id = '11111111-1111-4111-8111-111111111105';

update public.comm_messages
   set body = '재고가 5개 이하로 떨어지면 매일 아침 9시에 요약 알림을 받는 레시피입니다.',
       recipe = jsonb_build_object(
         'title', '재고 5개 이하 상품을 매일 아침 9시에 한 번에 받기',
         'tags', jsonb_build_array('재고관리', '알림'),
         'summary', '매일 아침 9시에 재고가 5개 이하인 상품만 골라서 한 줄로 알려줘요. 시트를 열어 볼 필요 없이 아침마다 알림을 받아요.',
         'situation', '상품이 30개 넘게 늘면서 어떤 상품이 곧 품절인지 매번 시트를 열어 확인하는 게 번거로웠어요. 알림이 너무 자주 오면 안 되니 하루 한 번으로 묶었습니다.',
         'code', '매일 아침 9시에 내 재고 시트에서 수량이 5개 이하이고 판매 중인 상품을 찾아서, #에이전트-액션로그 채널에 ''아침 재고 요약''이라는 제목으로 한 줄로 알려줘.',
         'reference', $md$```sql
-- 알림 대상 조회 (재고 5개 이하, 판매 중)
select sku, name, stock
from inventory
where active = true and stock <= 5
order by stock asc;
```

```ts
// 매일 09:00 KST 실행 — 에이전트 API로 채널에 요약 게시
await fetch(`${SITE_URL}/api/agent/messages`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${AGENT_TOKEN}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    channel: "agent-actionlog",
    kind: "action_log",
    body: `아침 재고 요약: 5개 이하 ${rows.length}건`,
  }),
});
```$md$,
         'result', '재고 확인에 쓰던 시간을 하루 10분에서 0분으로 줄였고, 품절로 인한 발주 지연이 한 달에 3건에서 0건이 됐어요. 결과는 `#에이전트-액션로그`에 매일 자동으로 쌓입니다.'
       )
 where id = '22222222-2222-4222-8222-222222222201';

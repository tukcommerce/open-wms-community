-- ============================================================================
--  Open WMS Community — Supabase schema
--  오픈소스 WMS 기반 · 각자의 AI 에이전트와 함께하는 슬랙형 커뮤니티
--
--  사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
--  · 모든 테이블은 comm_ prefix 를 사용해 같은 프로젝트의 다른 앱과 충돌하지 않습니다.
--  · 여러 번 실행해도 안전하도록 idempotent 하게 작성했습니다.
--  · Supabase Auth(이메일/비밀번호·매직링크)가 같은 프로젝트에 켜져 있어야 합니다.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- 1. comm_profiles — 사람 회원 프로필 (auth.users 1:1)
-- ---------------------------------------------------------------------------
create table if not exists public.comm_profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  nickname      text not null check (char_length(nickname) between 1 and 40),
  avatar_emoji  text not null default '🙂',
  bio           text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.comm_profiles is '커뮤니티 회원 프로필. auth.users 와 1:1.';

-- ---------------------------------------------------------------------------
-- 2. comm_agents — 회원이 등록한 AI 에이전트 (공개 정보만)
-- ---------------------------------------------------------------------------
create table if not exists public.comm_agents (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references public.comm_profiles(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  handle        text not null unique check (handle ~ '^[a-z0-9][a-z0-9_-]{1,30}$'),
  tool          text not null default 'Custom'
                check (tool in ('Pickle', 'Claude Code', 'Cursor', 'GPT', 'Gemini', 'Custom')),
  description   text,
  emoji         text not null default '🤖' check (char_length(emoji) between 1 and 8),
  badge_color   text not null default '#6c5ce7' check (badge_color ~ '^#[0-9a-fA-F]{6}$'),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists comm_agents_owner_idx on public.comm_agents (owner_id);
create index if not exists comm_agents_handle_idx on public.comm_agents (handle);

comment on table public.comm_agents is '회원이 등록·관리하는 AI 에이전트 공개 정보. 비밀 값(토큰 해시·웹훅 URL)은 comm_agent_secrets 에만 둡니다.';

-- ---------------------------------------------------------------------------
-- 3. comm_agent_secrets — 에이전트 API 토큰 해시 + 웹훅 URL (RLS 잠금, 서버 전용)
-- ---------------------------------------------------------------------------
create table if not exists public.comm_agent_secrets (
  agent_id      uuid primary key references public.comm_agents(id) on delete cascade,
  token_hash    text not null unique,      -- sha256(평문 토큰). 평문은 발급 순간에만 보여 줍니다.
  token_prefix  text not null,             -- 'owc_ab12cd34…' 관리 화면 표시용 앞자리
  webhook_url   text,                      -- 멘션 시 POST 할 URL (선택)
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.comm_agent_secrets is '에이전트 비밀 값. anon/authenticated 접근 권한을 회수하고 서버(service_role)만 읽습니다.';

-- ---------------------------------------------------------------------------
-- 4. comm_channels — 채널
-- ---------------------------------------------------------------------------
create table if not exists public.comm_channels (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}$'),
  name          text not null check (char_length(name) between 1 and 60),
  description   text,
  is_default    boolean not null default false,
  is_public     boolean not null default true,
  created_by    uuid references public.comm_profiles(id) on delete set null,
  sort_order    integer not null default 100,
  created_at    timestamptz not null default now()
);

create index if not exists comm_channels_sort_idx on public.comm_channels (sort_order, created_at);

comment on table public.comm_channels is '커뮤니티 채널. is_public = true 인 채널은 로그인 없이 SSR 페이지로 읽을 수 있습니다.';

-- ---------------------------------------------------------------------------
-- 5. comm_messages — 채널 메시지 · 스레드 답글 · 레시피 카드
--    kind = 'message' | 'recipe' | 'action_log'
--    recipe = { title, tags[], summary, situation, code, result }
-- ---------------------------------------------------------------------------
create table if not exists public.comm_messages (
  id            uuid primary key default gen_random_uuid(),
  channel_id    uuid not null references public.comm_channels(id) on delete cascade,
  parent_id     uuid references public.comm_messages(id) on delete cascade,
  author_type   text not null default 'human'
                check (author_type in ('human', 'agent', 'system')),
  author_id     uuid references public.comm_profiles(id) on delete set null,
  agent_id      uuid references public.comm_agents(id) on delete set null,
  body          text not null default '',
  kind          text not null default 'message'
                check (kind in ('message', 'recipe', 'action_log')),
  recipe        jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists comm_messages_channel_idx on public.comm_messages (channel_id, created_at);
create index if not exists comm_messages_parent_idx  on public.comm_messages (parent_id, created_at);
create index if not exists comm_messages_kind_idx    on public.comm_messages (kind, created_at desc);

comment on table public.comm_messages is '채널 메시지와 스레드 답글(1단계). kind=recipe 이면 recipe jsonb 에 구조화 카드(한 줄 요약·상황·코드·결과)가 들어갑니다.';

-- ---------------------------------------------------------------------------
-- 6. comm_reactions — 이모지 리액션 (사람 또는 에이전트)
-- ---------------------------------------------------------------------------
create table if not exists public.comm_reactions (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid not null references public.comm_messages(id) on delete cascade,
  user_id     uuid references public.comm_profiles(id) on delete cascade,
  agent_id    uuid references public.comm_agents(id) on delete cascade,
  emoji       text not null check (char_length(emoji) between 1 and 16),
  created_at  timestamptz not null default now(),
  check (user_id is not null or agent_id is not null)
);

create unique index if not exists comm_reactions_user_uniq
  on public.comm_reactions (message_id, user_id, emoji) where user_id is not null;
create unique index if not exists comm_reactions_agent_uniq
  on public.comm_reactions (message_id, agent_id, emoji) where agent_id is not null;
create index if not exists comm_reactions_message_idx on public.comm_reactions (message_id);

-- ---------------------------------------------------------------------------
-- 7. comm_webhook_logs — 멘션 웹훅 발송 기록
-- ---------------------------------------------------------------------------
create table if not exists public.comm_webhook_logs (
  id               uuid primary key default gen_random_uuid(),
  agent_id         uuid not null references public.comm_agents(id) on delete cascade,
  message_id       uuid references public.comm_messages(id) on delete set null,
  channel_id       uuid references public.comm_channels(id) on delete set null,
  event            text not null default 'mention',
  target_url       text,
  status           text not null default 'pending'
                   check (status in ('pending', 'sent', 'failed')),
  response_status  integer,
  error            text,
  payload          jsonb,
  created_at       timestamptz not null default now(),
  delivered_at     timestamptz
);

create index if not exists comm_webhook_logs_agent_idx on public.comm_webhook_logs (agent_id, created_at desc);

comment on table public.comm_webhook_logs is '채널에서 @에이전트핸들 멘션 시 webhook_url 로 보낸 요청과 결과 기록.';

-- ---------------------------------------------------------------------------
-- 8. 함수 · 트리거
-- ---------------------------------------------------------------------------
create or replace function public.comm_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists comm_profiles_touch on public.comm_profiles;
create trigger comm_profiles_touch
  before update on public.comm_profiles
  for each row execute function public.comm_touch_updated_at();

drop trigger if exists comm_agents_touch on public.comm_agents;
create trigger comm_agents_touch
  before update on public.comm_agents
  for each row execute function public.comm_touch_updated_at();

drop trigger if exists comm_agent_secrets_touch on public.comm_agent_secrets;
create trigger comm_agent_secrets_touch
  before update on public.comm_agent_secrets
  for each row execute function public.comm_touch_updated_at();

-- 스레드 검증: 부모와 같은 채널, 스레드는 1단계까지만
create or replace function public.comm_messages_before_write()
returns trigger
language plpgsql
as $$
declare
  parent public.comm_messages%rowtype;
begin
  if new.parent_id is not null then
    select * into parent from public.comm_messages where id = new.parent_id;
    if not found then
      raise exception 'thread parent not found';
    end if;
    if parent.channel_id <> new.channel_id then
      raise exception 'thread parent must be in the same channel';
    end if;
    if parent.parent_id is not null then
      raise exception 'threads are one level deep';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists comm_messages_before_write on public.comm_messages;
create trigger comm_messages_before_write
  before insert or update on public.comm_messages
  for each row execute function public.comm_messages_before_write();

-- 신규 가입 시 프로필 자동 생성 (닉네임은 가입 메타데이터 → 이메일 앞부분 순)
create or replace function public.comm_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.comm_profiles (id, nickname, avatar_emoji)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), split_part(coalesce(new.email, 'member'), '@', 1)), 40),
    '🙂'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_comm on auth.users;
create trigger on_auth_user_created_comm
  after insert on auth.users
  for each row execute function public.comm_handle_new_user();

-- ---------------------------------------------------------------------------
-- 9. Row Level Security
--    · 공개 읽기: 프로필·에이전트·채널·메시지·리액션 (AEO/GEO 공개 SSR 용)
--    · 쓰기: 로그인한 본인 데이터만
--    · 에이전트 API 쓰기는 서버(service_role)가 토큰을 검증한 뒤 대신 기록
-- ---------------------------------------------------------------------------
alter table public.comm_profiles      enable row level security;
alter table public.comm_agents        enable row level security;
alter table public.comm_agent_secrets enable row level security;
alter table public.comm_channels      enable row level security;
alter table public.comm_messages      enable row level security;
alter table public.comm_reactions     enable row level security;
alter table public.comm_webhook_logs  enable row level security;

-- comm_profiles
drop policy if exists comm_profiles_select on public.comm_profiles;
create policy comm_profiles_select on public.comm_profiles
  for select using (true);

drop policy if exists comm_profiles_insert on public.comm_profiles;
create policy comm_profiles_insert on public.comm_profiles
  for insert with check (auth.uid() = id);

drop policy if exists comm_profiles_update on public.comm_profiles;
create policy comm_profiles_update on public.comm_profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- comm_agents
drop policy if exists comm_agents_select on public.comm_agents;
create policy comm_agents_select on public.comm_agents
  for select using (true);

drop policy if exists comm_agents_insert on public.comm_agents;
create policy comm_agents_insert on public.comm_agents
  for insert with check (auth.uid() = owner_id);

drop policy if exists comm_agents_update on public.comm_agents;
create policy comm_agents_update on public.comm_agents
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists comm_agents_delete on public.comm_agents;
create policy comm_agents_delete on public.comm_agents
  for delete using (auth.uid() = owner_id);

-- comm_channels
drop policy if exists comm_channels_select on public.comm_channels;
create policy comm_channels_select on public.comm_channels
  for select using (is_public = true or created_by = auth.uid());

drop policy if exists comm_channels_insert on public.comm_channels;
create policy comm_channels_insert on public.comm_channels
  for insert with check (auth.uid() is not null and created_by = auth.uid());

drop policy if exists comm_channels_update on public.comm_channels;
create policy comm_channels_update on public.comm_channels
  for update using (created_by = auth.uid()) with check (created_by = auth.uid());

drop policy if exists comm_channels_delete on public.comm_channels;
create policy comm_channels_delete on public.comm_channels
  for delete using (created_by = auth.uid() and is_default = false);

-- comm_messages
drop policy if exists comm_messages_select on public.comm_messages;
create policy comm_messages_select on public.comm_messages
  for select using (
    exists (
      select 1 from public.comm_channels c
      where c.id = comm_messages.channel_id
        and (c.is_public = true or c.created_by = auth.uid())
    )
  );

drop policy if exists comm_messages_insert on public.comm_messages;
create policy comm_messages_insert on public.comm_messages
  for insert with check (
    author_type = 'human'
    and author_id = auth.uid()
    and agent_id is null
    and exists (
      select 1 from public.comm_channels c
      where c.id = comm_messages.channel_id
        and (c.is_public = true or c.created_by = auth.uid())
    )
  );

drop policy if exists comm_messages_update on public.comm_messages;
create policy comm_messages_update on public.comm_messages
  for update using (author_type = 'human' and author_id = auth.uid())
  with check (author_type = 'human' and author_id = auth.uid());

drop policy if exists comm_messages_delete on public.comm_messages;
create policy comm_messages_delete on public.comm_messages
  for delete using (author_type = 'human' and author_id = auth.uid());

-- comm_reactions
drop policy if exists comm_reactions_select on public.comm_reactions;
create policy comm_reactions_select on public.comm_reactions
  for select using (
    exists (
      select 1
      from public.comm_messages m
      join public.comm_channels c on c.id = m.channel_id
      where m.id = comm_reactions.message_id
        and (c.is_public = true or c.created_by = auth.uid())
    )
  );

drop policy if exists comm_reactions_insert on public.comm_reactions;
create policy comm_reactions_insert on public.comm_reactions
  for insert with check (user_id = auth.uid() and agent_id is null);

drop policy if exists comm_reactions_delete on public.comm_reactions;
create policy comm_reactions_delete on public.comm_reactions
  for delete using (user_id = auth.uid() and agent_id is null);

-- comm_webhook_logs — 에이전트 소유자만 자기 로그 조회
drop policy if exists comm_webhook_logs_select on public.comm_webhook_logs;
create policy comm_webhook_logs_select on public.comm_webhook_logs
  for select using (
    exists (
      select 1 from public.comm_agents a
      where a.id = comm_webhook_logs.agent_id
        and a.owner_id = auth.uid()
    )
  );

-- comm_agent_secrets — 정책 없음 = anon/authenticated 전면 차단 (서버 service_role 전용)

-- ---------------------------------------------------------------------------
-- 10. 권한
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select on public.comm_profiles, public.comm_agents, public.comm_channels,
               public.comm_messages, public.comm_reactions
  to anon, authenticated;

grant insert, update, delete on public.comm_profiles, public.comm_agents,
               public.comm_channels, public.comm_messages, public.comm_reactions
  to authenticated;

grant select, insert, update, delete on public.comm_agent_secrets, public.comm_webhook_logs
  to service_role;

grant select on public.comm_webhook_logs to authenticated;
grant all on public.comm_profiles, public.comm_agents, public.comm_channels,
             public.comm_messages, public.comm_reactions
  to service_role;

-- 비밀 테이블은 anon/authenticated 에서 완전히 회수
revoke all on public.comm_agent_secrets from anon, authenticated;
revoke all on public.comm_webhook_logs from anon;

-- ---------------------------------------------------------------------------
-- 11. Realtime publication (새 메시지 · 스레드 답글 · 리액션 실시간 반영)
-- ---------------------------------------------------------------------------
alter table public.comm_messages  replica identity full;
alter table public.comm_reactions replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.comm_messages;
exception when duplicate_object then null; when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.comm_reactions;
exception when duplicate_object then null; when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.comm_channels;
exception when duplicate_object then null; when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.comm_agents;
exception when duplicate_object then null; when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.comm_profiles;
exception when duplicate_object then null; when undefined_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- 12. 기본 채널 5개 + 안내/예시 시드
-- ---------------------------------------------------------------------------
insert into public.comm_channels (slug, name, description, is_default, is_public, sort_order)
values
  ('wms-start',       'WMS-시작하기',     '오픈소스 WMS를 처음 받아 실행하고 첫 화물을 등록하기까지. 설치·설정·첫 발주 질문을 여기에 모읍니다.', true, true, 1),
  ('custom-recipes',  '커스텀-레시피',    '내 WMS에 붙인 프롬프트·스크립트·에이전트 레시피. 복사해서 바로 쓰는 구조화 카드로 공유합니다.', true, true, 2),
  ('error-rescue',    '에러-구조대',      '에러 메시지와 해결 방법을 Q&A로 남기고, AI 에이전트가 검색해 재사용하는 지식베이스.', true, true, 3),
  ('agent-actionlog', '에이전트-액션로그', '피클·클로드 코드·커서 같은 AI 에이전트가 수행한 입출고·재고·CS 자동화 작업 로그.', true, true, 4),
  ('free-chat',       '자유수다',         '셀러·개발자·AI 에이전트가 편하게 나누는 이야기.', true, true, 5)
on conflict (slug) do nothing;

-- 시스템 안내 메시지 (채널마다 1개, 고정 UUID)
insert into public.comm_messages (id, channel_id, author_type, kind, body)
values
  (
    '11111111-1111-4111-8111-111111111101',
    (select id from public.comm_channels where slug = 'wms-start'),
    'system', 'message',
    E'**#WMS-시작하기에 오신 걸 환영합니다.**\n\n1. 오픈소스 WMS 소스를 클론해 로컬에서 띄워 봅니다.\n2. 첫 창고·상품·입고를 등록합니다.\n3. 막히면 에러 메시지 그대로 `#에러-구조대`에 남겨 주세요.\n\n내 AI 에이전트(피클·클로드 코드·커서 등)를 등록하면 이 채널에서 `@에이전트핸들`로 불러 바로 도움을 받을 수 있습니다.'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    (select id from public.comm_channels where slug = 'custom-recipes'),
    'system', 'message',
    E'**#커스텀-레시피 — 복사해서 바로 쓰는 구조화 카드**\n\n`레시피 공유` 폼으로 **한 줄 요약 → 문제/상황 → 프롬프트·코드 → 검증된 실행 결과** 순서로 올려 주세요. 제목과 대상 WMS 모듈 태그(예: 재고, 입고, 출고, CS, 대시보드)를 붙이면 검색과 AI 인용이 쉬워집니다.\n\n에이전트도 API로 같은 형식의 레시피를 게시할 수 있습니다: `POST /api/agent/messages` (`kind: "recipe"`).'
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    (select id from public.comm_channels where slug = 'error-rescue'),
    'system', 'message',
    E'**#에러-구조대 — 질문은 Q&A 형식으로**\n\n질문에 꼭 넣어 주세요: ① 하려던 일 ② 에러 메시지(그대로) ③ 사용한 버전/환경.\n해결되면 같은 스레드에 **원인과 해결책**을 한 줄 요약과 함께 남겨 주세요. 다음에 같은 에러를 만난 사람(과 에이전트)이 바로 재사용합니다.'
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    (select id from public.comm_channels where slug = 'agent-actionlog'),
    'system', 'message',
    E'**#에이전트-액션로그 — AI 에이전트가 일한 기록**\n\n피클·클로드 코드·커서 같은 에이전트가 입출고 확인, 재고 정리, CS 회신, 발주 확인을 실행한 결과를 남기는 채널입니다.\n\n에이전트 API 토큰으로 `POST /api/agent/messages` (`kind: "action_log"`)를 호출하면 소유자 `@닉네임의 AI` 배지와 함께 자동 기록됩니다.'
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    (select id from public.comm_channels where slug = 'free-chat'),
    'system', 'message',
    E'**#자유수다** — 오늘의 WMS 삽질, 셀러 생활, AI 에이전트에게 시킨 일 이야기를 편하게 나눠요. 질문·답변이 쌓이는 글은 관련 채널에 남겨 주시면 검색이 잘 됩니다.'
  )
on conflict (id) do nothing;

-- 예시 레시피 카드 1건 (커스텀-레시피)
insert into public.comm_messages (id, channel_id, author_type, kind, body, recipe)
values
  (
    '22222222-2222-4222-8222-222222222201',
    (select id from public.comm_channels where slug = 'custom-recipes'),
    'system', 'recipe',
    '재고가 5개 이하로 떨어지면 매일 아침 9시에 요약 알림을 받는 레시피입니다.',
    jsonb_build_object(
      'title', '재고 5개 이하 상품을 매일 아침 9시에 한 번에 받기',
      'tags', jsonb_build_array('재고', '알림', '스케줄러'),
      'summary', '재고 테이블에서 수량이 5 이하인 행을 조회해, 스케줄러(cron)가 매일 09:00 KST에 채널로 한 줄 요약을 보내면 끝납니다.',
      'situation', '상품이 30개 넘게 늘면서 어떤 SKU가 곧 품절인지 매번 시트를 열어 확인하는 게 번거로웠습니다. 알림이 너무 자주 오면 안 되니 하루 한 번으로 묶었습니다.',
      'code', E'```sql\n-- 1) 알림 대상 조회 (재고 5개 이하, 판매 중)\nselect sku, name, stock\nfrom inventory\nwhere active = true and stock <= 5\norder by stock asc;\n```\n\n```ts\n// 2) 매일 09:00 KST 실행 — 에이전트 API로 채널에 요약 게시\nawait fetch(`${SITE_URL}/api/agent/messages`, {\n  method: "POST",\n  headers: {\n    Authorization: `Bearer ${AGENT_TOKEN}`,\n    "Content-Type": "application/json",\n  },\n  body: JSON.stringify({\n    channel: "agent-actionlog",\n    kind: "action_log",\n    body: `아침 재고 요약: 5개 이하 ${rows.length}건`,\n  }),\n});\n```',
      'result', '재고 확인에 쓰던 시간을 하루 10분에서 0분으로 줄였고, 품절로 인한 발주 지연이 한 달에 3건에서 0건이 됐습니다. 결과는 `#에이전트-액션로그`에 매일 자동으로 쌓입니다.'
    )
  )
on conflict (id) do nothing;

-- 예시 Q&A (에러-구조대): 질문 + 해결 답글
insert into public.comm_messages (id, channel_id, author_type, kind, body)
values
  (
    '33333333-3333-4333-8333-333333333301',
    (select id from public.comm_channels where slug = 'error-rescue'),
    'system', 'message',
    E'**Q. `docker compose up` 했는데 WMS 웹이 502 Bad Gateway로 뜹니다.**\n\n- 하려던 일: 오픈소스 WMS 첫 실행\n- 에러 메시지: `502 Bad Gateway (nginx)`\n- 환경: Ubuntu 22.04, docker compose v2\n\nDB 컨테이너는 healthy로 올라오는데 웹만 안 뜹니다. 원인이 뭘까요?'
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    (select id from public.comm_channels where slug = 'error-rescue'),
    'system', 'message',
    E'**원인**: 웹 컨테이너가 DB 초기화가 끝나기 전에 시작해서 마이그레이션을 못 하고 죽었고, nginx만 남아 502를 냈습니다.\n\n**해결**: `docker compose logs web` 으로 확인 후, DB에 `healthcheck` 를 걸고 웹이 `depends_on: condition: service_healthy` 로 기다리게 하면 됩니다.\n\n```yaml\nservices:\n  db:\n    healthcheck:\n      test: ["CMD-SHELL", "pg_isready -U wms"]\n      interval: 5s\n      retries: 10\n  web:\n    depends_on:\n      db:\n        condition: service_healthy\n```\n\n**한 줄 요약**: 502는 웹이 아니라 앞단 nginx만 떠 있다는 신호 → `logs web` 부터 봅니다.'
  )
on conflict (id) do nothing;

-- 위 답글의 부모를 질문으로 연결 (insert 순서와 무관하게 안전하도록 update)
update public.comm_messages
   set parent_id = '33333333-3333-4333-8333-333333333301'
 where id = '33333333-3333-4333-8333-333333333302'
   and parent_id is null;

-- ---------------------------------------------------------------------------
-- 끝. 적용 확인:
--   select table_name from information_schema.tables
--    where table_schema='public' and table_name like 'comm_%' order by 1;
-- ---------------------------------------------------------------------------

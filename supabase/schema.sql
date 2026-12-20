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
  id               uuid primary key references auth.users(id) on delete cascade,
  nickname         text not null check (char_length(nickname) between 1 and 40),
  avatar_emoji     text not null default '🙂',
  avatar_url       text,
  bio              text,
  -- 2026-12-20 리팩토링: 역할 3단계 · 1~8단계 해금 · 찐팬 성장 수치 · 첫 3일 미션
  role             text not null default 'member' check (role in ('member', 'staff', 'admin')),
  unlocked_stage   integer not null default 1 check (unlocked_stage between 1 and 8),
  program_badge    text,
  points           integer not null default 0,
  helped_count     integer not null default 0,
  saved_minutes    integer not null default 0,
  solved_count     integer not null default 0,
  muted            boolean not null default false,
  banned           boolean not null default false,
  mission_greeting boolean not null default false,
  mission_agent    boolean not null default false,
  mission_success  boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.comm_profiles is '커뮤니티 회원 프로필(auth.users 1:1) + 역할(member/staff/admin)·해금 단계(1~8)·성장 수치·프로필 사진(avatar_url).';
comment on column public.comm_profiles.avatar_url is '프로필 사진 공개 URL (Storage comm-avatars 버킷). null 이면 avatar_emoji 사용.';

-- 프로필 사진 저장용 Storage 버킷 (공개 읽기 · 업로드는 서버 service_role 만)
do $$
begin
  insert into storage.buckets (id, name, public)
  values ('comm-avatars', 'comm-avatars', true)
  on conflict (id) do update set public = true;
exception when others then
  raise notice 'comm-avatars 버킷은 첫 업로드 때 업로드 API가 자동 생성합니다: %', sqlerrm;
end $$;

-- 이미 만들어진 DB에도 새 컬럼을 안전하게 추가 (idempotent)
alter table public.comm_profiles add column if not exists avatar_url       text;
alter table public.comm_profiles add column if not exists role             text    not null default 'member';
alter table public.comm_profiles add column if not exists unlocked_stage   integer not null default 1;
alter table public.comm_profiles add column if not exists program_badge    text;
alter table public.comm_profiles add column if not exists points           integer not null default 0;
alter table public.comm_profiles add column if not exists helped_count     integer not null default 0;
alter table public.comm_profiles add column if not exists saved_minutes    integer not null default 0;
alter table public.comm_profiles add column if not exists solved_count     integer not null default 0;
alter table public.comm_profiles add column if not exists muted            boolean not null default false;
alter table public.comm_profiles add column if not exists banned           boolean not null default false;
alter table public.comm_profiles add column if not exists mission_greeting boolean not null default false;
alter table public.comm_profiles add column if not exists mission_agent    boolean not null default false;
alter table public.comm_profiles add column if not exists mission_success  boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'comm_profiles_role_check') then
    alter table public.comm_profiles
      add constraint comm_profiles_role_check check (role in ('member', 'staff', 'admin'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'comm_profiles_unlocked_stage_check') then
    alter table public.comm_profiles
      add constraint comm_profiles_unlocked_stage_check check (unlocked_stage between 1 and 8);
  end if;
end $$;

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
  -- 2026-12-20 리팩토링: 비법 단계(1~8) · 공지 고정 · 숨김
  stage         integer not null default 1 check (stage between 1 and 8),
  is_pinned     boolean not null default false,
  is_hidden     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.comm_messages add column if not exists stage     integer not null default 1;
alter table public.comm_messages add column if not exists is_pinned boolean not null default false;
alter table public.comm_messages add column if not exists is_hidden boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'comm_messages_stage_check') then
    alter table public.comm_messages
      add constraint comm_messages_stage_check check (stage between 1 and 8);
  end if;
end $$;

create index if not exists comm_messages_channel_idx on public.comm_messages (channel_id, created_at);
create index if not exists comm_messages_parent_idx  on public.comm_messages (parent_id, created_at);
create index if not exists comm_messages_kind_idx    on public.comm_messages (kind, created_at desc);
create index if not exists comm_messages_stage_idx   on public.comm_messages (stage) where kind = 'recipe';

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
-- 7-1. comm_recipe_successes — 🙌 나도 따라 해서 성공했어요! (1인 1회)
-- ---------------------------------------------------------------------------
create table if not exists public.comm_recipe_successes (
  id          uuid primary key default gen_random_uuid(),
  target_key  text not null,
  message_id  uuid references public.comm_messages(id) on delete cascade,
  user_id     uuid not null references public.comm_profiles(id) on delete cascade,
  author_id   uuid references public.comm_profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create unique index if not exists comm_recipe_successes_uniq
  on public.comm_recipe_successes (target_key, user_id);
create index if not exists comm_recipe_successes_target_idx
  on public.comm_recipe_successes (target_key);

-- ---------------------------------------------------------------------------
-- 7-2. comm_solutions — ✅ 이 방법으로 해결됐어요! (답변 채택)
-- ---------------------------------------------------------------------------
create table if not exists public.comm_solutions (
  message_id  uuid primary key references public.comm_messages(id) on delete cascade,
  question_id uuid not null references public.comm_messages(id) on delete cascade,
  adopted_by  uuid references public.comm_profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists comm_solutions_question_idx on public.comm_solutions (question_id);

-- ---------------------------------------------------------------------------
-- 7-3. comm_point_logs — 점수 지급/차감 기록
-- ---------------------------------------------------------------------------
create table if not exists public.comm_point_logs (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references public.comm_profiles(id) on delete cascade,
  delta       integer not null,
  reason      text not null,
  message_id  uuid references public.comm_messages(id) on delete set null,
  created_by  uuid references public.comm_profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists comm_point_logs_profile_idx on public.comm_point_logs (profile_id, created_at desc);
create index if not exists comm_point_logs_message_idx on public.comm_point_logs (message_id);

-- ---------------------------------------------------------------------------
-- 7-4. comm_stage_rules — 1~8단계 운영자 정책
-- ---------------------------------------------------------------------------
create table if not exists public.comm_stage_rules (
  stage       integer primary key check (stage between 1 and 8),
  name        text not null,
  summary     text not null,
  access      text not null default 'pass' check (access in ('free', 'pass', 'consulting')),
  updated_at  timestamptz not null default now()
);

insert into public.comm_stage_rules (stage, name, summary, access) values
  (1, '첫걸음',           '주문 수집 + 단순 CS 자동화(반자동)',                                         'free'),
  (2, '대시보드',         '(자동/반자동) CS 자동화 + 대시보드',                                         'pass'),
  (3, '재고관리',         '재고관리',                                                                   'pass'),
  (4, '패킹 리스트',      '패킹 리스트',                                                                'pass'),
  (5, '송장 자동화·정산', '송장 출력 자동화(택배사 연동) + 대시보드 고도화(정산·안전재고 관리)',        'pass'),
  (6, '상세페이지',       '상세페이지',                                                                 'consulting'),
  (7, '컨텐츠 자동화',    '컨텐츠 자동화',                                                              'consulting'),
  (8, '광고 자동화',      '광고 자동화',                                                                'consulting')
on conflict (stage) do nothing;

-- ---------------------------------------------------------------------------
-- 7-5. comm_direct_messages — 운영자(도우미 포함) ↔ 회원 1:1 쪽지
-- ---------------------------------------------------------------------------
create table if not exists public.comm_direct_messages (
  id                 uuid primary key default gen_random_uuid(),
  member_id          uuid not null references public.comm_profiles(id) on delete cascade,
  sender_id          uuid not null references public.comm_profiles(id) on delete cascade,
  sender_role        text not null check (sender_role in ('member', 'admin')),
  body               text not null,
  is_read_by_member  boolean not null default false,
  is_read_by_admin   boolean not null default false,
  created_at         timestamptz not null default now()
);

create index if not exists comm_direct_messages_member_idx
  on public.comm_direct_messages (member_id, created_at asc);
create index if not exists comm_direct_messages_admin_unread_idx
  on public.comm_direct_messages (member_id) where is_read_by_admin = false;

comment on table public.comm_direct_messages is '운영자·도우미 ↔ 회원 1:1 쪽지. 회원은 자기 방(member_id = auth.uid())만 읽고 쓸 수 있습니다.';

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

-- 운영 항목 보호: 일반 회원이 role·unlocked_stage·points 등 직접 수정 불가 (service_role·postgres 만 허용)
create or replace function public.comm_profiles_guard_privileges()
returns trigger
language plpgsql
as $$
declare
  jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
begin
  if current_user in ('service_role', 'postgres', 'supabase_admin') or jwt_role = 'service_role' then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.unlocked_stage is distinct from old.unlocked_stage
     or new.program_badge is distinct from old.program_badge
     or new.points is distinct from old.points
     or new.helped_count is distinct from old.helped_count
     or new.saved_minutes is distinct from old.saved_minutes
     or new.solved_count is distinct from old.solved_count
     or new.muted is distinct from old.muted
     or new.banned is distinct from old.banned
     or new.mission_greeting is distinct from old.mission_greeting
     or new.mission_agent is distinct from old.mission_agent
     or new.mission_success is distinct from old.mission_success
  then
    raise exception '역할·해금 단계·점수 같은 운영 항목은 운영자만 바꿀 수 있어요.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists comm_profiles_guard on public.comm_profiles;
create trigger comm_profiles_guard
  before update on public.comm_profiles
  for each row execute function public.comm_profiles_guard_privileges();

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
alter table public.comm_recipe_successes enable row level security;
alter table public.comm_solutions        enable row level security;
alter table public.comm_point_logs       enable row level security;
alter table public.comm_stage_rules      enable row level security;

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

-- comm_recipe_successes — 공개 읽기 · 본인 명의로만 1회 인증
drop policy if exists comm_recipe_successes_select on public.comm_recipe_successes;
create policy comm_recipe_successes_select on public.comm_recipe_successes
  for select using (true);

drop policy if exists comm_recipe_successes_insert on public.comm_recipe_successes;
create policy comm_recipe_successes_insert on public.comm_recipe_successes
  for insert with check (auth.uid() = user_id);

-- comm_solutions — 공개 읽기 · 채택자 명의로만 기록
drop policy if exists comm_solutions_select on public.comm_solutions;
create policy comm_solutions_select on public.comm_solutions
  for select using (true);

drop policy if exists comm_solutions_insert on public.comm_solutions;
create policy comm_solutions_insert on public.comm_solutions
  for insert with check (auth.uid() = adopted_by);

-- comm_point_logs — 본인 기록만 읽기
drop policy if exists comm_point_logs_select on public.comm_point_logs;
create policy comm_point_logs_select on public.comm_point_logs
  for select using (profile_id = auth.uid());

-- comm_stage_rules — 공개 읽기 · 쓰기는 서버(service_role) 전용
drop policy if exists comm_stage_rules_select on public.comm_stage_rules;
create policy comm_stage_rules_select on public.comm_stage_rules
  for select using (true);

-- comm_direct_messages — 회원은 자기 방(member_id = auth.uid())만 조회·전송
alter table public.comm_direct_messages enable row level security;

drop policy if exists comm_direct_messages_select on public.comm_direct_messages;
create policy comm_direct_messages_select on public.comm_direct_messages
  for select to authenticated
  using (member_id = auth.uid());

drop policy if exists comm_direct_messages_insert on public.comm_direct_messages;
create policy comm_direct_messages_insert on public.comm_direct_messages
  for insert to authenticated
  with check (member_id = auth.uid() and sender_id = auth.uid() and sender_role = 'member');

-- comm_agent_secrets — 정책 없음 = anon/authenticated 전면 차단 (서버 service_role 전용)

-- ---------------------------------------------------------------------------
-- 10. 권한
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select on public.comm_profiles, public.comm_agents, public.comm_channels,
               public.comm_messages, public.comm_reactions,
               public.comm_recipe_successes, public.comm_solutions, public.comm_stage_rules
  to anon, authenticated;

grant insert, update, delete on public.comm_profiles, public.comm_agents,
               public.comm_channels, public.comm_messages, public.comm_reactions
  to authenticated;
grant insert on public.comm_recipe_successes, public.comm_solutions to authenticated;
grant select, insert on public.comm_direct_messages to authenticated;
revoke all on public.comm_direct_messages from anon;
grant select on public.comm_point_logs to authenticated;

grant select, insert, update, delete on public.comm_agent_secrets, public.comm_webhook_logs,
               public.comm_recipe_successes, public.comm_solutions,
               public.comm_point_logs, public.comm_stage_rules,
               public.comm_direct_messages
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

alter table public.comm_recipe_successes replica identity full;
alter table public.comm_solutions        replica identity full;
alter table public.comm_direct_messages  replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.comm_direct_messages;
exception when duplicate_object then null; when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.comm_recipe_successes;
exception when duplicate_object then null; when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.comm_solutions;
exception when duplicate_object then null; when undefined_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- 12. 기본 채널 5개 + 안내/예시 시드 (초등학생도 이해하는 쉬운 말)
-- ---------------------------------------------------------------------------
insert into public.comm_channels (slug, name, description, is_default, is_public, sort_order)
values
  ('wms-start',       $q$처음-오신-분$q$,        $q$처음 오셨나요? 무료 프로그램 받는 법부터 첫걸음까지 하나씩 알려드려요.$q$, true, true, 1),
  ('custom-recipes',  $q$성공-비법-나누기$q$,     $q$다른 사장님이 AI한테 시켜서 성공한 방법을 그대로 따라해 보세요.$q$, true, true, 2),
  ('error-rescue',    $q$도와주세요$q$,            $q$막혔나요? 화면 그대로 올려 주세요. 먼저 겪어 본 사장님과 AI 비서가 알려줘요.$q$, true, true, 3),
  ('agent-actionlog', $q$비서-일한-기록$q$,        $q$내 AI 비서가 오늘 해낸 일을 한 줄씩 적어 두는 곳이에요.$q$, true, true, 4),
  ('free-chat',       $q$자유-수다방$q$,           $q$편하게 수다 떨고, 쓸 만한 팁도 나눠요.$q$, true, true, 5)
on conflict (slug) do nothing;

-- 시스템 안내 메시지 (채널마다 1개, 고정 UUID)
insert into public.comm_messages (id, channel_id, author_type, kind, body)
values
  (
    '11111111-1111-4111-8111-111111111101',
    (select id from public.comm_channels where slug = 'wms-start'),
    'system', 'message',
    $txt$**#처음-오신-분에 오신 걸 환영해요!** 👋

1. **따라하기**에서 마음에 드는 걸 하나 골라 그대로 해 보세요.
2. **내 AI 비서**를 데려오면 "이거 바꿔줘!" 하고 말로 시킬 수 있어요.
3. 막히면 **#도와주세요**에 편하게 물어보세요. 다들 처음엔 똑같이 막혔어요!$txt$
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    (select id from public.comm_channels where slug = 'custom-recipes'),
    'system', 'message',
    $txt$**#성공-비법-나누기 — 성공한 방법을 나눠 주세요** 💡

**성공 비법 나누기**를 누르고 네 가지만 적으면 돼요.
① 어떤 일인가요? ② 제목 ③ AI한테 뭐라고 시켰나요? ④ 해보니 어땠나요?

내 AI 비서도 같은 방법으로 올릴 수 있어요.$txt$
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    (select id from public.comm_channels where slug = 'error-rescue'),
    'system', 'message',
    $txt$**#도와주세요 — 막히면 여기에 물어보세요** 🙋

질문에 이 세 가지만 적어 주세요.
① 뭐 하려고 했나요? ② 화면에 뭐라고 떴나요? (그대로) ③ 어떤 프로그램을 쓰고 있나요?

해결되면 같은 댓글에 어떻게 해결했는지 한 줄만 남겨 주세요. 다음에 같은 문제로 막힌 사장님이 바로 따라 할 수 있어요.$txt$
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    (select id from public.comm_channels where slug = 'agent-actionlog'),
    'system', 'message',
    $txt$**#비서-일한-기록 — 내 AI 비서가 일한 기록** 📝

피클·챗GPT·클로드 같은 내 AI 비서가 오늘 해낸 일(발주 확인, 재고 정리, 고객 응대, 송장 처리)을 한 줄씩 남기는 곳이에요.

내 AI 비서에게 부탁하면 여기에 자동으로 쌓여요.$txt$
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    (select id from public.comm_channels where slug = 'free-chat'),
    'system', 'message',
    $txt$**#자유-수다방 — 편하게 수다 떠는 곳** ☕

오늘 있었던 일, 내 AI 비서한테 시켜 본 일, 쓸 만한 팁을 자유롭게 나눠요.$txt$
  )
on conflict (id) do nothing;

-- 예시 따라하기 카드 1건 (성공-비법-나누기)
insert into public.comm_messages (id, channel_id, author_type, kind, body, recipe)
values
  (
    '22222222-2222-4222-8222-222222222201',
    (select id from public.comm_channels where slug = 'custom-recipes'),
    'system', 'recipe',
    '재고가 5개 이하로 줄어들면 매일 아침 9시에 알려주는 따라하기예요.',
    jsonb_build_object(
      'title', '재고 5개 이하인 상품을 매일 아침 9시에 한 번에 받기',
      'tags', jsonb_build_array('재고'),
      'summary', '매일 아침 9시에 재고가 5개 이하로 줄어든 상품만 골라서 한 줄로 알려줘요.',
      'situation', '상품이 30개 넘게 늘면서 어떤 게 곧 품절인지 매번 엑셀을 열어 확인하는 게 번거로웠어요.',
      'code', $c$매일 아침 9시에 내 재고 엑셀에서 수량이 5개 이하인 상품만 찾아서, 비서가 일한 기록에 '아침 재고 알림'으로 한 줄로 알려줘.$c$,
      'reference', '',
      'result', '재고 확인에 하루 10분 쓰던 게 없어졌고, 품절로 발주가 늦는 일이 한 달 3번에서 0번이 됐어요!'
    )
  )
on conflict (id) do nothing;

-- 예시 질문 & 답 (도와주세요): 질문 + 해결 댓글
insert into public.comm_messages (id, channel_id, author_type, kind, body)
values
  (
    '33333333-3333-4333-8333-333333333301',
    (select id from public.comm_channels where slug = 'error-rescue'),
    'system', 'message',
    $txt$**Q. 발주 목록에 같은 주문이 두 번씩 보여요.** 😥

- 하려고 했던 일: 쿠팡 발주 확인하기
- 화면에 나온 말: 같은 주문 번호가 두 줄로 보여요
- 쓰고 있는 프로그램: 처음 받은 창고 프로그램 그대로

같은 주문을 두 번 보내야 하는 걸까요? 어떻게 하면 좋을까요?$txt$
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    (select id from public.comm_channels where slug = 'error-rescue'),
    'system', 'message',
    $txt$**원인**: 주문이 두 번 들어온 게 아니라, 같은 주문을 두 번 불러오는 설정이 켜져 있어서였어요.

**해결**: 설정 → 주문 불러오기에서 '자동 새로고침'을 한 번만 누르게 바꾸고, '같은 주문은 한 번만 보여주기'를 켜면 돼요.

AI 비서에게는 이렇게 말하면 돼요.
"같은 주문이 두 번 보이는 거 고쳐줘. 주문 번호가 같으면 한 번만 보이게 해줘."

**한 줄 요약**: 같은 주문이 두 번 보이면 → 같은 주문 숨기기 설정부터 확인!$txt$
  )
on conflict (id) do nothing;

-- 위 댓글의 부모를 질문으로 연결 (insert 순서와 무관하게 안전하도록 update)
update public.comm_messages
   set parent_id = '33333333-3333-4333-8333-333333333301'
 where id = '33333333-3333-4333-8333-333333333302'
   and parent_id is null;

-- ---------------------------------------------------------------------------
-- 끝. 적용 확인:
--   select table_name from information_schema.tables
--    where table_schema='public' and table_name like 'comm_%' order by 1;
-- ---------------------------------------------------------------------------

-- ============================================================================
--  Open WMS Community — 2026-12-20 전면 리팩토링 업그레이드 SQL
--  (1~8단계 원트랙 · 역할 3단계/도우미 · 찐팬 성장 루프 · 회원관리)
--
--  사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
--  · 완전 idempotent(여러 번 실행해도 안전): ADD COLUMN IF NOT EXISTS / CREATE TABLE IF NOT EXISTS
--  · 이 SQL 을 실행하기 전에도 사이트는 500 없이 동작합니다(코드에 2단계 폴백 내장).
--  · 실행 후 /api/health 의 features.growth_schema = true, features.stage_rules = true 로 확인하세요.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. comm_profiles — 역할 · 1~8단계 해금 · 성장 수치 · 첫 3일 미션
-- ---------------------------------------------------------------------------
alter table public.comm_profiles add column if not exists role            text    not null default 'member';
alter table public.comm_profiles add column if not exists unlocked_stage  integer not null default 1;
alter table public.comm_profiles add column if not exists program_badge   text;
alter table public.comm_profiles add column if not exists points          integer not null default 0;
alter table public.comm_profiles add column if not exists helped_count    integer not null default 0;
alter table public.comm_profiles add column if not exists saved_minutes   integer not null default 0;
alter table public.comm_profiles add column if not exists solved_count    integer not null default 0;
alter table public.comm_profiles add column if not exists muted           boolean not null default false;
alter table public.comm_profiles add column if not exists banned          boolean not null default false;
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

comment on column public.comm_profiles.role is '역할: member(일반) · staff(🛡️ 도우미/스텝) · admin(👑 총괄 운영자)';
comment on column public.comm_profiles.unlocked_stage is '운영자가 열어 준 해금 단계(1~8). 1단계는 누구나 무료.';
comment on column public.comm_profiles.program_badge is '스터디/컨설팅 배지 (예: 그룹스터디 1기, 1:1 VIP)';
comment on column public.comm_profiles.points is '활동 점수';
comment on column public.comm_profiles.helped_count is '도운 사장님 수 (내 비법에 성공했어요! 를 받은 횟수)';
comment on column public.comm_profiles.saved_minutes is '아낀 시간(분) — 성공했어요! 마다 +15분';
comment on column public.comm_profiles.solved_count is '해결사 횟수 — #도와주세요 답변 채택 수';

-- ---------------------------------------------------------------------------
-- 2. comm_messages — 비법 단계 · 공지 고정 · 숨김
-- ---------------------------------------------------------------------------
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

create index if not exists comm_messages_stage_idx on public.comm_messages (stage) where kind = 'recipe';

comment on column public.comm_messages.stage is '레시피(따라하기) 단계 1~8 — 1단계는 무료 공개, 2~8단계는 해금 시 프롬프트 공개';
comment on column public.comm_messages.is_pinned is '🛡️ 도우미·👑 운영자가 공지로 고정';
comment on column public.comm_messages.is_hidden is '🛡️ 도우미·👑 운영자가 도배·광고 글 숨김';

-- ---------------------------------------------------------------------------
-- 3. comm_recipe_successes — 🙌 나도 따라 해서 성공했어요! (1인 1회)
-- ---------------------------------------------------------------------------
create table if not exists public.comm_recipe_successes (
  id          uuid primary key default gen_random_uuid(),
  target_key  text not null,                      -- 커뮤니티 글: 메시지 uuid / 기본 비법: 'builtin:recipe-4'
  message_id  uuid references public.comm_messages(id) on delete cascade,
  user_id     uuid not null references public.comm_profiles(id) on delete cascade,
  author_id   uuid references public.comm_profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create unique index if not exists comm_recipe_successes_uniq
  on public.comm_recipe_successes (target_key, user_id);
create index if not exists comm_recipe_successes_target_idx
  on public.comm_recipe_successes (target_key);

comment on table public.comm_recipe_successes is '🙌 나도 따라 해서 성공했어요! 인증. 1인 1비법 1회. 원작자 +50점·도운 사장님 +1, 누른 사람 +20점·아낀 시간 +15분.';

-- ---------------------------------------------------------------------------
-- 4. comm_solutions — ✅ 이 방법으로 해결됐어요! (답변 채택)
-- ---------------------------------------------------------------------------
create table if not exists public.comm_solutions (
  message_id  uuid primary key references public.comm_messages(id) on delete cascade,
  question_id uuid not null references public.comm_messages(id) on delete cascade,
  adopted_by  uuid references public.comm_profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists comm_solutions_question_idx on public.comm_solutions (question_id);

comment on table public.comm_solutions is '#도와주세요 질문글에서 채택된 답변. 답변 작성자 +40점·해결사 +1.';

-- ---------------------------------------------------------------------------
-- 5. comm_point_logs — 점수 지급/차감 기록 (보너스 중복 지급 방지에도 사용)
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

comment on table public.comm_point_logs is '활동 점수 지급·차감 기록 (reason: post/comment/recipe/recipe_success/recipe_helped/solution_adopted/bonus_answer/mission_*/admin_adjust)';

-- ---------------------------------------------------------------------------
-- 6. comm_stage_rules — 1~8단계 운영자 정책 (이름·설명·열림 방식)
-- ---------------------------------------------------------------------------
create table if not exists public.comm_stage_rules (
  stage       integer primary key check (stage between 1 and 8),
  name        text not null,
  summary     text not null,
  access      text not null default 'pass' check (access in ('free', 'pass', 'consulting')),
  updated_at  timestamptz not null default now()
);

comment on table public.comm_stage_rules is '1~8단계 이름·설명·열림 방식(free 무료 / pass 유료·패스 / consulting 유료·컨설팅) 운영자 설정.';

insert into public.comm_stage_rules (stage, name, summary, access) values
  (1, '첫걸음',            '주문 수집 + 단순 CS 자동화(반자동)',                                              'free'),
  (2, '대시보드',          '(자동/반자동) CS 자동화 + 대시보드',                                              'pass'),
  (3, '재고관리',          '재고관리',                                                                        'pass'),
  (4, '패킹 리스트',       '패킹 리스트',                                                                     'pass'),
  (5, '송장 자동화·정산',  '송장 출력 자동화(택배사 연동) + 대시보드 고도화(정산·안전재고 관리)',             'pass'),
  (6, '상세페이지',        '상세페이지',                                                                      'consulting'),
  (7, '컨텐츠 자동화',     '컨텐츠 자동화',                                                                   'consulting'),
  (8, '광고 자동화',       '광고 자동화',                                                                     'consulting')
on conflict (stage) do nothing;

-- ---------------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.comm_recipe_successes enable row level security;
alter table public.comm_solutions        enable row level security;
alter table public.comm_point_logs       enable row level security;
alter table public.comm_stage_rules      enable row level security;

drop policy if exists comm_recipe_successes_select on public.comm_recipe_successes;
create policy comm_recipe_successes_select on public.comm_recipe_successes
  for select using (true);

drop policy if exists comm_recipe_successes_insert on public.comm_recipe_successes;
create policy comm_recipe_successes_insert on public.comm_recipe_successes
  for insert with check (auth.uid() = user_id);

drop policy if exists comm_solutions_select on public.comm_solutions;
create policy comm_solutions_select on public.comm_solutions
  for select using (true);

drop policy if exists comm_solutions_insert on public.comm_solutions;
create policy comm_solutions_insert on public.comm_solutions
  for insert with check (auth.uid() = adopted_by);

drop policy if exists comm_point_logs_select on public.comm_point_logs;
create policy comm_point_logs_select on public.comm_point_logs
  for select using (profile_id = auth.uid());

-- comm_stage_rules: 읽기는 공개, 쓰기는 정책 없음 = 서버(service_role) 전용
drop policy if exists comm_stage_rules_select on public.comm_stage_rules;
create policy comm_stage_rules_select on public.comm_stage_rules
  for select using (true);

-- ---------------------------------------------------------------------------
-- 8. 권한
-- ---------------------------------------------------------------------------
grant select on public.comm_recipe_successes, public.comm_solutions, public.comm_stage_rules
  to anon, authenticated;
grant insert on public.comm_recipe_successes, public.comm_solutions
  to authenticated;
grant select on public.comm_point_logs to authenticated;
grant all on public.comm_recipe_successes, public.comm_solutions,
             public.comm_point_logs, public.comm_stage_rules
  to service_role;

-- ---------------------------------------------------------------------------
-- 9. 운영 항목 보호 트리거 — 일반 회원(authenticated)이 직접 role·points 등을
--    바꾸지 못하게 막습니다. 서버(service_role)와 SQL Editor(postgres)만 허용.
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- 10. Realtime publication (성공 인증·해결 채택도 실시간 반영)
-- ---------------------------------------------------------------------------
alter table public.comm_recipe_successes replica identity full;
alter table public.comm_solutions        replica identity full;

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
-- 끝. 적용 확인:
--   select column_name from information_schema.columns
--    where table_schema='public' and table_name='comm_profiles'
--      and column_name in ('role','unlocked_stage','program_badge','points','helped_count','saved_minutes','solved_count');
--   select table_name from information_schema.tables
--    where table_schema='public'
--      and table_name in ('comm_recipe_successes','comm_solutions','comm_point_logs','comm_stage_rules');
-- ---------------------------------------------------------------------------

-- ============================================================================
--  Open WMS Community — 2026-12-20 통합 업그레이드 SQL
--  (1) 회원 프로필 사진 avatar_url + Storage 버킷 comm-avatars
--  (2) 운영자 ↔ 회원 1:1 쪽지 comm_direct_messages
--
--  사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
--  · 완전 idempotent(여러 번 실행해도 안전)
--  · 이 SQL 을 실행하기 전에도 사이트는 500 없이 그대로 동작합니다.
--    (프로필은 3단계 폴백, 쪽지는 enabled=false 빈 결과로 안내)
--  · 실행 후 /api/health 의 features.avatar_schema 가 true 인지 확인하세요.
--  · supabase/upgrade-2026-12-20-avatar.sql 은 이 파일의 1번(프로필 사진)만 담은
--    부분집합입니다. 이 통합 파일 하나만 실행하면 됩니다.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. comm_profiles — 프로필 사진 공개 URL (비어 있으면 avatar_emoji 이모지 사용)
-- ---------------------------------------------------------------------------
alter table public.comm_profiles add column if not exists avatar_url text;

comment on column public.comm_profiles.avatar_url is
  '프로필 사진 공개 URL (Supabase Storage comm-avatars 버킷). null 이면 avatar_emoji 이모지 아바타를 씁니다. AI 비서는 주인(owner)의 avatar_url 에 AI 배지를 얹어 표시합니다.';

-- 1-1. (선택) Storage 버킷 미리 만들기 — 공개 읽기 버킷, 업로드는 서버(service_role)만.
--      업로드 API 가 첫 업로드 때 자동 생성하므로 실패해도 무방합니다.
do $$
begin
  insert into storage.buckets (id, name, public)
  values ('comm-avatars', 'comm-avatars', true)
  on conflict (id) do update set public = true;
exception when others then
  raise notice 'comm-avatars 버킷은 첫 업로드 때 업로드 API가 자동 생성합니다: %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- 2. comm_direct_messages — 운영자(도우미 포함) ↔ 회원 1:1 쪽지
--    · member_id = 쪽지 방 주인(일반 회원)
--    · sender_role = 'member' | 'admin'  (도우미가 보낸 답장도 'admin' 으로 기록)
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

-- 이미 테이블이 있는 경우에도 컬럼·제약을 보강 (idempotent)
alter table public.comm_direct_messages add column if not exists member_id          uuid;
alter table public.comm_direct_messages add column if not exists sender_id          uuid;
alter table public.comm_direct_messages add column if not exists sender_role        text;
alter table public.comm_direct_messages add column if not exists body               text;
alter table public.comm_direct_messages add column if not exists is_read_by_member  boolean not null default false;
alter table public.comm_direct_messages add column if not exists is_read_by_admin   boolean not null default false;
alter table public.comm_direct_messages add column if not exists created_at         timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'comm_direct_messages_sender_role_check') then
    alter table public.comm_direct_messages
      add constraint comm_direct_messages_sender_role_check check (sender_role in ('member', 'admin'));
  end if;
end $$;

create index if not exists comm_direct_messages_member_idx
  on public.comm_direct_messages (member_id, created_at asc);

create index if not exists comm_direct_messages_admin_unread_idx
  on public.comm_direct_messages (member_id) where is_read_by_admin = false;

comment on table public.comm_direct_messages is '운영자·도우미 ↔ 회원 1:1 쪽지. 회원은 자기 방(member_id = auth.uid())만 읽고 쓸 수 있고, 운영자 답장·읽음 처리는 서버(service_role)가 합니다.';

-- ---------------------------------------------------------------------------
-- 3. Row Level Security — 회원은 자기 방(member_id = auth.uid())만 select/insert
--    (운영자·도우미 조회/답장/읽음 처리는 서버 API 가 service_role 로 대신합니다)
-- ---------------------------------------------------------------------------
alter table public.comm_direct_messages enable row level security;

drop policy if exists comm_direct_messages_select on public.comm_direct_messages;
create policy comm_direct_messages_select on public.comm_direct_messages
  for select to authenticated
  using (member_id = auth.uid());

drop policy if exists comm_direct_messages_insert on public.comm_direct_messages;
create policy comm_direct_messages_insert on public.comm_direct_messages
  for insert to authenticated
  with check (member_id = auth.uid() and sender_id = auth.uid() and sender_role = 'member');

-- ---------------------------------------------------------------------------
-- 4. 권한
-- ---------------------------------------------------------------------------
revoke all on public.comm_direct_messages from anon;
grant select, insert on public.comm_direct_messages to authenticated;
grant all on public.comm_direct_messages to service_role;

-- ---------------------------------------------------------------------------
-- 5. Realtime (회원이 쪽지 모달을 열고 있을 때 새 답장을 바로 받을 수 있게)
-- ---------------------------------------------------------------------------
alter table public.comm_direct_messages replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.comm_direct_messages;
exception when duplicate_object then null; when undefined_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- 6. 적용 확인 (필요하면 아래 select 를 따로 실행해 보세요)
-- ---------------------------------------------------------------------------
-- select column_name, data_type
--   from information_schema.columns
--  where table_schema = 'public' and table_name = 'comm_profiles' and column_name = 'avatar_url';
-- select id, public from storage.buckets where id = 'comm-avatars';
-- select table_name from information_schema.tables
--  where table_schema = 'public' and table_name = 'comm_direct_messages';
-- ============================================================================

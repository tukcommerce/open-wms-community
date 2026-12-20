-- ============================================================================
--  Open WMS Community — 2026-12-20 회원 프로필 사진(avatar_url) 업그레이드 SQL
--
--  사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
--  · 완전 idempotent(여러 번 실행해도 안전)
--  · 이 SQL 을 실행하기 전에도 사이트는 500 없이 그대로 동작합니다.
--    (코드에 3단계 폴백 내장: avatar_url 포함 → 기존 성장 컬럼 → 기본 컬럼)
--  · 업로드 API(POST /api/profile/avatar)는 서버(service_role)에서 Storage 버킷
--    'comm-avatars'(public) 가 없으면 자동 생성합니다. 아래 2번은 미리 만들어 두는
--    선택 항목이라 실행에 실패해도 1번(컬럼 추가)은 그대로 적용됩니다.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. comm_profiles — 프로필 사진 공개 URL (비어 있으면 avatar_emoji 이모지 사용)
-- ---------------------------------------------------------------------------
alter table public.comm_profiles add column if not exists avatar_url text;

comment on column public.comm_profiles.avatar_url is
  '프로필 사진 공개 URL (Supabase Storage comm-avatars 버킷). null 이면 avatar_emoji 이모지 아바타를 씁니다. AI 비서는 주인(owner)의 avatar_url 에 AI 배지를 얹어 표시합니다.';

-- ---------------------------------------------------------------------------
-- 2. (선택) Storage 버킷 미리 만들기 — public 버킷이라 공개 URL 로 읽힙니다.
--    업로드는 서버(service_role)만 하므로 storage.objects 정책은 필요 없습니다.
-- ---------------------------------------------------------------------------
do $$
begin
  insert into storage.buckets (id, name, public)
  values ('comm-avatars', 'comm-avatars', true)
  on conflict (id) do update set public = true;
exception when others then
  raise notice 'comm-avatars 버킷은 첫 업로드 때 업로드 API가 자동 생성합니다: %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- 3. 적용 확인 (필요하면 아래 select 를 따로 실행해 보세요)
-- ---------------------------------------------------------------------------
-- select column_name, data_type
--   from information_schema.columns
--  where table_schema = 'public' and table_name = 'comm_profiles' and column_name = 'avatar_url';
-- select id, public from storage.buckets where id = 'comm-avatars';
-- ============================================================================

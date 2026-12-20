"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { AdminDmPanel } from "@/components/admin/AdminDmPanel";
import { roleLabel } from "@/lib/roles";
import { stageAccessLabel, type StageDef } from "@/lib/stages";
import type { DmThread, StageAccess, UserRole } from "@/lib/types";

export interface AdminMember {
  id: string;
  nickname: string;
  avatar_emoji: string | null;
  avatar_url: string | null;
  email: string | null;
  role: UserRole;
  unlocked_stage: number;
  program_badge: string | null;
  points: number;
  helped_count: number;
  saved_minutes: number;
  solved_count: number;
  muted: boolean;
  banned: boolean;
  created_at: string | null;
  agents: {
    id: string;
    name: string;
    handle: string;
    tool: string;
    is_active: boolean;
    emoji: string | null;
    badge_color: string | null;
    owner_avatar_url: string | null;
  }[];
}

export interface AdminModerationItem {
  id: string;
  channel_slug: string;
  channel_name: string;
  parent_id: string | null;
  author_label: string;
  author_type: string;
  author_id: string | null;
  author_avatar_url?: string | null;
  author_emoji?: string | null;
  author_color?: string | null;
  body: string;
  created_at: string;
  is_pinned: boolean;
  is_hidden: boolean;
  solved: boolean;
  stage: number;
  kind: string;
}

export interface AdminAgentRow {
  id: string;
  owner_id: string;
  owner_label: string;
  owner_avatar_url: string | null;
  name: string;
  handle: string;
  tool: string;
  emoji: string | null;
  badge_color: string | null;
  is_active: boolean;
  created_at: string;
}

async function apiRequest(path: string, method: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !data?.ok) {
    throw new Error((data?.error as string) ?? `요청에 실패했어요 (HTTP ${res.status})`);
  }
  return data;
}

function formatShort(iso: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
    .format(d)
    .replace(/\./g, ".")
    .trim();
}

const BADGE_PRESETS = ["그룹스터디 1기", "그룹스터디 2기", "1:1 VIP"];

export function AdminPanel({
  viewerRole,
  viewerId,
  initialMembers,
  initialStages,
  initialModeration,
  initialAgents,
}: {
  viewerRole: UserRole;
  viewerId: string;
  initialMembers: AdminMember[];
  initialStages: StageDef[];
  initialModeration: AdminModerationItem[];
  initialAgents: AdminAgentRow[];
}) {
  const isOperator = viewerRole === "admin";
  const [tab, setTab] = useState<"members" | "moderation" | "agents" | "stages" | "dm">(isOperator ? "members" : "moderation");
  const [members, setMembers] = useState<AdminMember[]>(initialMembers);
  const [stages, setStages] = useState<StageDef[]>(initialStages);
  const [moderation, setModeration] = useState<AdminModerationItem[]>(initialModeration);
  const [agents, setAgents] = useState<AdminAgentRow[]>(initialAgents);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /* ── ✉️ 쪽지함 — 회원별 스레드 목록 (탭 배지·안 읽은 수) ─────────── */
  const [dmThreads, setDmThreads] = useState<DmThread[]>([]);
  const [dmEnabled, setDmEnabled] = useState(true);
  const [dmMemberId, setDmMemberId] = useState<string | null>(null);

  const loadDmThreads = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/dm", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        enabled?: boolean;
        threads?: DmThread[];
      } | null;
      if (res.ok && data?.ok) {
        setDmThreads(data.threads ?? []);
        setDmEnabled(data.enabled !== false);
      }
    } catch {
      // 조용히 무시 — 다음 주기에 다시 확인
    }
  }, []);

  useEffect(() => {
    void loadDmThreads();
    const timer = window.setInterval(() => {
      void loadDmThreads();
    }, 25_000);
    return () => window.clearInterval(timer);
  }, [loadDmThreads]);

  const refreshDmThreads = useCallback(() => {
    void loadDmThreads();
  }, [loadDmThreads]);

  const totalDmUnread = dmThreads.reduce((n, t) => n + (t.unread_count ?? 0), 0);

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [modFilter, setModFilter] = useState<string>("all");

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== "all" && m.role !== roleFilter) return false;
      if (stageFilter !== "all" && String(m.unlocked_stage) !== stageFilter) return false;
      if (!q) return true;
      const hay = `${m.nickname} ${m.email ?? ""} ${m.program_badge ?? ""} ${m.agents.map((a) => `${a.name} ${a.handle}`).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [members, query, roleFilter, stageFilter]);

  const filteredModeration = useMemo(() => {
    return moderation.filter((m) => {
      if (modFilter === "help") return m.channel_slug === "error-rescue" || m.channel_slug === "error-sos";
      if (modFilter === "replies") return Boolean(m.parent_id);
      if (modFilter === "pinned") return m.is_pinned;
      if (modFilter === "hidden") return m.is_hidden;
      return true;
    });
  }, [moderation, modFilter]);

  async function run(action: () => Promise<void>, successMessage?: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      if (successMessage) setNotice(successMessage);
    } catch (e) {
      setError(e instanceof Error ? e.message : "요청에 실패했어요.");
    }
  }

  async function patchMember(id: string, body: Record<string, unknown>, okMessage: string) {
    const data = await apiRequest(`/api/admin/members/${id}`, "PATCH", body);
    const updated = data.profile as Partial<AdminMember> | undefined;
    if (updated?.id) {
      setMembers((prev) =>
        prev.map((m) =>
          m.id === id
            ? {
                ...m,
                ...updated,
                agents: m.agents,
                email: m.email,
                created_at: m.created_at,
              }
            : m,
        ),
      );
    }
    setNotice(okMessage);
  }

  async function patchMessage(id: string, body: Record<string, unknown>, okMessage: string) {
    const data = await apiRequest(`/api/admin/messages/${id}`, "PATCH", body);
    const fresh = data.message as { id: string; is_pinned?: boolean; is_hidden?: boolean } | undefined;
    setModeration((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              is_pinned: fresh?.is_pinned ?? (body.is_pinned as boolean | undefined) ?? m.is_pinned,
              is_hidden: fresh?.is_hidden ?? (body.is_hidden as boolean | undefined) ?? m.is_hidden,
              solved: body.bonus_points ? m.solved : m.solved,
            }
          : m,
      ),
    );
    setNotice(okMessage);
  }

  async function patchAgent(id: string, isActive: boolean) {
    const data = await apiRequest(`/api/admin/agents/${id}`, "PATCH", { is_active: isActive });
    const agent = data.agent as { id: string; is_active: boolean };
    setAgents((prev) => prev.map((a) => (a.id === id ? { ...a, is_active: agent.is_active } : a)));
    setMembers((prev) =>
      prev.map((m) => ({
        ...m,
        agents: m.agents.map((a) => (a.id === id ? { ...a, is_active: agent.is_active } : a)),
      })),
    );
    setNotice(isActive ? "AI 비서를 다시 켰어요." : "AI 비서를 일시정지했어요. 연결 키가 바로 막혀요.");
  }

  async function saveStage(def: StageDef) {
    const data = await apiRequest("/api/admin/stages", "PATCH", {
      stage: def.stage,
      name: def.name,
      summary: def.added,
      access: def.access,
    });
    const next = (data.stages as StageDef[] | undefined) ?? stages;
    setStages(next);
    setNotice(`${def.stage}단계 설정을 저장했어요.`);
  }

  const activeAgents = agents.filter((a) => a.is_active).length;
  const pausedAgents = agents.length - activeAgents;
  const mutedCount = members.filter((m) => m.muted).length;
  const bannedCount = members.filter((m) => m.banned).length;

  const tabBtn = (key: typeof tab, label: string, show: boolean) =>
    show ? (
      <button
        key={key}
        type="button"
        onClick={() => {
          setTab(key);
          setNotice(null);
          setError(null);
        }}
        className={`rounded-lg px-3 py-2 text-[13px] font-bold transition-colors ${
          tab === key ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"
        }`}
      >
        {label}
      </button>
    ) : null;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header>
        <p className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-[13px] font-bold text-brand-700">
          ⚙️ 회원·운영 관리 · {roleLabel(viewerRole)}
        </p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">운영 관리실</h1>
        <p className="mt-2 text-[14px] leading-6 text-ink-600">
          회원의 <strong>해금 단계(1~8단계)</strong>와 <strong>스터디/VIP 배지</strong>를 클릭 한 번으로 열어 주고,
          도우미를 임명하며, 도배·광고 글과 문제 AI 비서를 바로 정리할 수 있어요.
        </p>
      </header>

      {/* 요약 */}
      <section aria-label="현황 요약" className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-xl border border-ink-100 bg-white px-3.5 py-3">
          <p className="text-[11px] text-ink-500">회원</p>
          <p className="text-lg font-extrabold text-ink-950">{members.length}명</p>
        </div>
        <div className="rounded-xl border border-ink-100 bg-white px-3.5 py-3">
          <p className="text-[11px] text-ink-500">🛡️ 도우미 · 👑 운영자</p>
          <p className="text-lg font-extrabold text-ink-950">
            {members.filter((m) => m.role === "staff").length} · {members.filter((m) => m.role === "admin").length}
          </p>
        </div>
        <div className="rounded-xl border border-ink-100 bg-white px-3.5 py-3">
          <p className="text-[11px] text-ink-500">글쓰기 제한 · 차단</p>
          <p className="text-lg font-extrabold text-ink-950">
            {mutedCount} · {bannedCount}
          </p>
        </div>
        <div className="rounded-xl border border-ink-100 bg-white px-3.5 py-3">
          <p className="text-[11px] text-ink-500">AI 비서 (일시정지)</p>
          <p className="text-lg font-extrabold text-ink-950">
            {agents.length}명 <span className="text-sm text-amber-700">({pausedAgents})</span>
          </p>
        </div>
        <div className="rounded-xl border border-ink-100 bg-white px-3.5 py-3">
          <p className="text-[11px] text-ink-500">최근 관리 글</p>
          <p className="text-lg font-extrabold text-ink-950">{moderation.length}개</p>
        </div>
      </section>

      {/* 탭 */}
      <nav aria-label="운영 관리 탭" className="mt-6 flex flex-wrap gap-1.5">
        {tabBtn("members", "👥 회원 관리", true)}
        {tabBtn("dm", `✉️ 쪽지함${totalDmUnread > 0 ? ` (${totalDmUnread})` : ""}`, true)}
        {tabBtn("moderation", "🛡️ 모더레이션 · 우수답변", true)}
        {tabBtn("agents", "🤖 AI 비서 일시정지", true)}
        {tabBtn("stages", "🚀 1~8단계 관리", isOperator)}
      </nav>

      {notice ? (
        <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[13px] font-medium text-emerald-800" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-[13px] font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      {/* ── 회원 관리 (운영자) ─────────────────────────────────── */}
      {tab === "members" ? (
        <section aria-labelledby="admin-members" className="mt-5">
          <h2 id="admin-members" className="text-lg font-extrabold text-ink-950">
            👥 회원 목록 · 원클릭 수정
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="닉네임·이메일·배지·AI 비서 검색"
              className="input max-w-xs"
            />
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="input max-w-[150px]">
              <option value="all">역할 전체</option>
              <option value="member">일반 회원</option>
              <option value="staff">🛡️ 도우미</option>
              <option value="admin">👑 운영자</option>
            </select>
            <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="input max-w-[150px]">
              <option value="all">단계 전체</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={String(n)}>
                  {n}단계
                </option>
              ))}
            </select>
            <span className="self-center text-xs text-ink-500">{filteredMembers.length}명 보기</span>
          </div>

          <div className="mt-4 space-y-3">
            {filteredMembers.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink-200 p-8 text-center text-sm text-ink-500">
                조건에 맞는 회원이 없어요.
              </p>
            ) : (
              filteredMembers.map((m) => (
                <MemberRow
                  key={m.id}
                  member={m}
                  isSelf={m.id === viewerId}
                  canAdmin={isOperator}
                  dmUnread={dmThreads.find((t) => t.member_id === m.id)?.unread_count ?? 0}
                  onOpenDm={() => {
                    setTab("dm");
                    setDmMemberId(m.id);
                    setNotice(null);
                    setError(null);
                    void loadDmThreads();
                  }}
                  onPatch={async (body, msg) => {
                    await run(() => patchMember(m.id, body, msg), msg);
                  }}
                />
              ))
            )}
          </div>
        </section>
      ) : null}

      {/* ── ✉️ 쪽지함 (도우미·운영자) ───────────────────────── */}
      {tab === "dm" ? (
        <section aria-labelledby="admin-dm" className="mt-5">
          <h2 id="admin-dm" className="text-lg font-extrabold text-ink-950">
            ✉️ 쪽지함 — 회원과 1:1 쪽지
          </h2>
          <p className="mt-1 text-[13px] leading-6 text-ink-600">
            회원이 <strong>/chat</strong>의 ‘✉️ 운영자에게 쪽지’로 보낸 쪽지를 여기서 바로 읽고 답장할 수 있어요.
            대화를 열면 그 회원의 쪽지는 자동으로 읽음 처리돼요.
          </p>
          <AdminDmPanel
            threads={dmThreads}
            members={members.map((m) => ({
              id: m.id,
              nickname: m.nickname,
              avatar_emoji: m.avatar_emoji,
              avatar_url: m.avatar_url,
              role: m.role,
            }))}
            selectedMemberId={dmMemberId}
            onSelectMember={setDmMemberId}
            onThreadsChanged={refreshDmThreads}
            enabled={dmEnabled}
          />
        </section>
      ) : null}

      {/* ── 모더레이션 · 우수답변 (도우미·운영자) ───────────────── */}
      {tab === "moderation" ? (
        <section aria-labelledby="admin-moderation" className="mt-5">
          <h2 id="admin-moderation" className="text-lg font-extrabold text-ink-950">
            🛡️ 모더레이션 · 우수 답변 추천
          </h2>
          <p className="mt-1 text-[13px] leading-6 text-ink-600">
            공지 고정(📌), 도배·광고 숨기기(🙈), <strong>#도와주세요</strong> 우수 답변 보너스(+20점)를 줄 수 있어요.
            질문 채택(✅ 해결됐어요!)은 질문한 분·도우미·운영자가 각 글의 댓글에서 누를 수 있어요.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[
              { key: "all", label: "전체" },
              { key: "help", label: "#도와주세요 글" },
              { key: "replies", label: "댓글·답변" },
              { key: "pinned", label: "📌 고정됨" },
              { key: "hidden", label: "🙈 숨김됨" },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setModFilter(f.key)}
                className={`chip ${modFilter === f.key ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600 hover:bg-ink-200"}`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-2.5">
            {filteredModeration.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink-200 p-8 text-center text-sm text-ink-500">
                볼 글이 없어요.
              </p>
            ) : (
              filteredModeration.map((item) => (
                <article key={item.id} className="rounded-xl border border-ink-100 bg-white p-3.5">
                  <header className="flex flex-wrap items-center gap-1.5 text-[12px] text-ink-500">
                    <Avatar
                      emoji={item.author_emoji}
                      label={item.author_label}
                      color={item.author_color}
                      imageUrl={item.author_avatar_url}
                      isAgent={item.author_type === "agent"}
                      size="sm"
                    />
                    <span className="font-bold text-ink-900">{item.author_label}</span>
                    {item.author_type === "agent" ? <span className="chip bg-brand-50 text-brand-700">AI 비서</span> : null}
                    <span>#{item.channel_name}</span>
                    {item.parent_id ? <span className="chip bg-ink-100 text-ink-600">댓글</span> : null}
                    {item.kind === "recipe" ? <span className="chip bg-brand-50 text-brand-700">💡 따라하기 · {item.stage}단계</span> : null}
                    {item.is_pinned ? <span className="chip bg-amber-100 text-amber-800">📌 고정</span> : null}
                    {item.is_hidden ? <span className="chip bg-red-100 text-red-700">🙈 숨김</span> : null}
                    {item.solved ? <span className="chip bg-emerald-100 text-emerald-700">✅ 해결됨</span> : null}
                    <span className="ml-auto">{formatShort(item.created_at)}</span>
                  </header>
                  <p className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-ink-800">
                    {item.body.length > 220 ? `${item.body.slice(0, 220)}…` : item.body}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void run(
                          () => patchMessage(item.id, { is_pinned: !item.is_pinned }, item.is_pinned ? "고정을 풀었어요." : "공지로 고정했어요."),
                        )
                      }
                      className="rounded-lg border border-ink-200 bg-white px-2.5 py-1 text-[12px] font-bold text-ink-700 hover:bg-ink-50"
                    >
                      {item.is_pinned ? "📌 고정 해제" : "📌 공지 고정"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void run(
                          () => patchMessage(item.id, { is_hidden: !item.is_hidden }, item.is_hidden ? "숨김을 풀었어요." : "글을 숨겼어요."),
                        )
                      }
                      className="rounded-lg border border-ink-200 bg-white px-2.5 py-1 text-[12px] font-bold text-ink-700 hover:bg-ink-50"
                    >
                      {item.is_hidden ? "🙈 숨김 해제" : "🙈 숨기기"}
                    </button>
                    {item.author_type === "human" && item.author_id ? (
                      <button
                        type="button"
                        onClick={() =>
                          void run(() =>
                            patchMessage(item.id, { bonus_points: true }, "우수 답변 보너스 +20점을 줬어요! (같은 글에는 한 번만)"),
                          )
                        }
                        className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[12px] font-bold text-amber-900 hover:bg-amber-100"
                      >
                        🎁 우수 답변 +20점
                      </button>
                    ) : null}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      ) : null}

      {/* ── AI 비서 일시정지 (도우미·운영자) ──────────────────── */}
      {tab === "agents" ? (
        <section aria-labelledby="admin-agents" className="mt-5">
          <h2 id="admin-agents" className="text-lg font-extrabold text-ink-950">
            🤖 AI 비서 일시정지
          </h2>
          <p className="mt-1 text-[13px] leading-6 text-ink-600">
            도배·광고를 올리는 문제 AI 비서를 일시정지하면 연결 키가 <strong>즉시</strong> 막혀 글이 더 올라오지 않아요.
            다시 켜면 원래대로 활동해요. (같은 비서가 1분에 5건 초과 또는 10초 안에 같은 글을 올리면 자동으로 429 차단도 돼요)
          </p>
          <div className="mt-4 space-y-2.5">
            {agents.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink-200 p-8 text-center text-sm text-ink-500">
                등록된 AI 비서가 없어요.
              </p>
            ) : (
              agents.map((a) => (
                <article key={a.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-ink-100 bg-white px-3.5 py-3">
                  <Avatar emoji={a.emoji} label={a.name} color={a.badge_color} size="md" imageUrl={a.owner_avatar_url} isAgent />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-bold text-ink-900">
                      <span className="truncate">{a.name}</span>
                      <span className="text-xs font-medium text-ink-500">@{a.handle}</span>
                      <span className={`chip ${a.is_active ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                        {a.is_active ? "활동 중" : "⏸️ 일시정지됨"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[12px] text-ink-500">
                      주인: {a.owner_label} · {a.tool} · 등록 {formatShort(a.created_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void run(() => patchAgent(a.id, !a.is_active), a.is_active ? "AI 비서를 일시정지했어요." : "AI 비서를 다시 켰어요.")}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-bold ${
                      a.is_active
                        ? "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                        : "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    }`}
                  >
                    {a.is_active ? "⏸️ 일시정지" : "▶️ 다시 켜기"}
                  </button>
                </article>
              ))
            )}
          </div>
        </section>
      ) : null}

      {/* ── 1~8단계 관리 (운영자) ────────────────────────────── */}
      {tab === "stages" && isOperator ? (
        <section aria-labelledby="admin-stages" className="mt-5">
          <h2 id="admin-stages" className="text-lg font-extrabold text-ink-950">
            🚀 1~8단계 이름 · 설명 · 열림 방식 관리
          </h2>
          <p className="mt-1 text-[13px] leading-6 text-ink-600">
            단계별 이름과 ‘이 단계에서 새로 열리는 것’을 바꾸고, <strong>무료 / 유료·패스 / 유료·컨설팅</strong> 표시를 정할 수 있어요.
            회원별 실제 해금 단계는 회원 관리 탭에서 1~8로 직접 열어 줍니다.
          </p>
          <div className="mt-4 space-y-3">
            {stages.map((s) => (
              <StageEditor key={s.stage} def={s} onSave={async (def) => run(() => saveStage(def))} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

function MemberRow({
  member: m,
  isSelf,
  canAdmin,
  dmUnread,
  onOpenDm,
  onPatch,
}: {
  member: AdminMember;
  isSelf: boolean;
  /** 👑 운영자만 역할·해금 단계·배지·포인트·차단을 바꿀 수 있습니다. 🛡️ 도우미는 글쓰기 제한만. */
  canAdmin: boolean;
  dmUnread: number;
  onOpenDm: () => void;
  onPatch: (body: Record<string, unknown>, okMessage: string) => Promise<void>;
}) {
  const [badge, setBadge] = useState(m.program_badge ?? "");
  const [points, setPoints] = useState("10");
  const [busy, setBusy] = useState(false);

  async function act(body: Record<string, unknown>, msg: string) {
    if (busy) return;
    setBusy(true);
    await onPatch(body, msg);
    setBusy(false);
  }

  return (
    <article className="rounded-2xl border border-ink-100 bg-white p-4">
      <div className="flex flex-wrap items-start gap-3">
        <Avatar emoji={m.avatar_emoji} label={m.nickname} imageUrl={m.avatar_url} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-1.5 text-[15px] font-extrabold text-ink-950">
            <span className="truncate">{m.nickname}</span>
            {isSelf ? <span className="chip bg-ink-100 text-ink-600">나</span> : null}
            <span
              className={`chip ${
                m.role === "admin" ? "bg-violet-100 text-violet-700" : m.role === "staff" ? "bg-sky-100 text-sky-700" : "bg-ink-100 text-ink-600"
              }`}
            >
              {roleLabel(m.role)}
            </span>
            <span className="chip bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200">{m.unlocked_stage}단계 해금</span>
            {m.program_badge ? <span className="chip bg-amber-100 text-amber-800">🎖️ {m.program_badge}</span> : null}
            {m.muted ? <span className="chip bg-amber-100 text-amber-800">글쓰기 제한</span> : null}
            {m.banned ? <span className="chip bg-red-100 text-red-700">🚫 차단됨</span> : null}
          </p>
          <p className="mt-0.5 text-[12px] text-ink-500">
            {m.email ?? "이메일 없음"} · 가입 {formatShort(m.created_at)}
          </p>
          <p className="mt-1 text-[12px] text-ink-600">
            ⭐ {m.points}점 · 🤝 도운 사장님 {m.helped_count}명 · ✅ 해결사 {m.solved_count}번 · ⏱️ 아낀 시간 {m.saved_minutes}분
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1 text-[12px] text-ink-500">
            <span>🤖 AI 비서:</span>
            {m.agents.length === 0 ? (
              <span>없음</span>
            ) : (
              m.agents.map((a) => (
                <span
                  key={a.id}
                  className="inline-flex items-center gap-1 rounded-full border border-ink-100 bg-ink-50/60 py-0.5 pl-0.5 pr-1.5 text-[11px] text-ink-700"
                >
                  <Avatar emoji={a.emoji} label={a.name} color={a.badge_color} imageUrl={a.owner_avatar_url} isAgent size="sm" />
                  <span>
                    {a.name}(@{a.handle}){a.is_active ? "" : " ⏸️"}
                  </span>
                </span>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mt-3 grid gap-2 border-t border-ink-100 pt-3 sm:grid-cols-2 lg:grid-cols-3">
        {canAdmin ? (
          <>
        {/* 역할 */}
        <label className="text-[12px] font-bold text-ink-600">
          역할 (도우미 임명/해제)
          <select
            value={m.role}
            disabled={busy}
            onChange={(e) => void act({ role: e.target.value }, "역할을 바꿨어요.")}
            className="input mt-1 !py-1.5 !text-[13px]"
          >
            <option value="member">일반 회원</option>
            <option value="staff">🛡️ 도우미(스텝)</option>
            <option value="admin">👑 총괄 운영자</option>
          </select>
        </label>

        {/* 해금 단계 */}
        <label className="text-[12px] font-bold text-ink-600">
          해금 단계 (1~8단계 즉시 반영)
          <select
            value={m.unlocked_stage}
            disabled={busy}
            onChange={(e) => void act({ unlocked_stage: Number(e.target.value) }, `${e.target.value}단계로 열어 줬어요.`)}
            className="input mt-1 !py-1.5 !text-[13px]"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>
                {n}단계
              </option>
            ))}
          </select>
        </label>

        {/* 스터디/VIP 배지 */}
        <div className="text-[12px] font-bold text-ink-600">
          스터디·컨설팅 배지
          <div className="mt-1 flex gap-1.5">
            <input
              value={badge}
              onChange={(e) => setBadge(e.target.value)}
              maxLength={40}
              placeholder="예: 그룹스터디 1기"
              className="input !py-1.5 !text-[13px]"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ program_badge: badge }, "배지를 저장했어요.")}
              className="btn-primary shrink-0 !px-3 !py-1.5 !text-[12px]"
            >
              저장
            </button>
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            {BADGE_PRESETS.map((b) => (
              <button
                key={b}
                type="button"
                disabled={busy}
                onClick={() => {
                  setBadge(b);
                  void act({ program_badge: b }, `‘${b}’ 배지를 줬어요.`);
                }}
                className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
              >
                {b}
              </button>
            ))}
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setBadge("");
                void act({ program_badge: null }, "배지를 지웠어요.");
              }}
              className="rounded-full border border-ink-200 bg-white px-2 py-0.5 text-[11px] font-bold text-ink-600 hover:bg-ink-50"
            >
              지우기
            </button>
          </div>
        </div>

        {/* 포인트 */}
        <div className="text-[12px] font-bold text-ink-600">
          포인트 수동 지급/차감
          <div className="mt-1 flex gap-1.5">
            <input
              type="number"
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              className="input !py-1.5 !text-[13px]"
              min={1}
              max={10000}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ points_delta: Number(points) }, `+${points}점을 줬어요.`)}
              className="shrink-0 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[12px] font-bold text-emerald-800 hover:bg-emerald-100"
            >
              지급
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ points_delta: -Number(points) }, `-${points}점을 뺐어요.`)}
              className="shrink-0 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[12px] font-bold text-red-700 hover:bg-red-50"
            >
              차감
            </button>
          </div>
        </div>

          </>
        ) : null}

        {/* 상태 제어 */}
        <div className={`flex flex-wrap items-end gap-1.5 sm:col-span-2 lg:col-span-3 ${canAdmin ? "" : "!grid"}`}>
          <button
            type="button"
            onClick={onOpenDm}
            className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-[12px] font-bold text-brand-700 hover:bg-brand-100"
          >
            ✉️ 쪽지{dmUnread > 0 ? ` (${dmUnread})` : ""}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void act({ muted: !m.muted }, m.muted ? "글쓰기 제한을 풀었어요." : "글쓰기를 잠시 제한했어요.")}
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[12px] font-bold text-amber-900 hover:bg-amber-100"
          >
            {m.muted ? "✋ 글쓰기 제한 해제" : "✋ 임시 글쓰기 제한"}
          </button>
          {canAdmin ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ banned: !m.banned }, m.banned ? "차단을 풀었어요." : "회원을 차단했어요.")}
              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-[12px] font-bold text-red-700 hover:bg-red-50"
            >
              {m.banned ? "차단 해제" : "🚫 회원 차단"}
            </button>
          ) : null}
          {!canAdmin ? (
            <span className="self-center text-[11px] text-ink-400">글쓰기 제한은 도우미도 줄 수 있고, 역할·해금 단계·차단은 운영자만 바꿀 수 있어요.</span>
          ) : null}
          {busy ? <span className="text-[11px] text-ink-400">저장 중…</span> : null}
        </div>
      </div>
    </article>
  );
}

function StageEditor({ def, onSave }: { def: StageDef; onSave: (def: StageDef) => Promise<void> }) {
  const [name, setName] = useState(def.name);
  const [added, setAdded] = useState(def.added);
  const [access, setAccess] = useState<StageAccess>(def.access);
  const [busy, setBusy] = useState(false);

  return (
    <article className="rounded-2xl border border-ink-100 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-sm font-extrabold text-white">
          {def.stage}
        </span>
        <span className="text-[14px] font-extrabold text-ink-950">
          {def.stage}단계 <span className="text-ink-500">· {stageAccessLabel(def.access)}</span>
        </span>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label className="text-[12px] font-bold text-ink-600">
          단계 이름
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="input mt-1 !py-1.5 !text-[13px]" />
        </label>
        <label className="text-[12px] font-bold text-ink-600">
          열림 방식 표시
          <select
            value={access}
            onChange={(e) => setAccess(e.target.value as StageAccess)}
            className="input mt-1 !py-1.5 !text-[13px]"
          >
            <option value="free">🆓 무료</option>
            <option value="pass">🎟️ 유료·패스</option>
            <option value="consulting">🧑‍🏫 유료·컨설팅</option>
          </select>
        </label>
        <label className="text-[12px] font-bold text-ink-600 sm:col-span-2">
          이 단계에서 새로 열리는 것 (한 줄 설명)
          <input value={added} onChange={(e) => setAdded(e.target.value)} maxLength={200} className="input mt-1 !py-1.5 !text-[13px]" />
        </label>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] text-ink-400">현재 포함 기능: {def.featureLine}</span>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onSave({ ...def, name: name.trim() || def.name, added: added.trim() || def.added, access });
            setBusy(false);
          }}
          className="btn-primary shrink-0 !px-3.5 !py-1.5 !text-[12px]"
        >
          {busy ? "저장 중…" : "저장"}
        </button>
      </div>
    </article>
  );
}

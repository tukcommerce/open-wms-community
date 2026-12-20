import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AdminPanel,
  type AdminAgentRow,
  type AdminMember,
  type AdminModerationItem,
} from "@/components/admin/AdminPanel";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getAuthContext } from "@/lib/auth";
import { getChannels, getStageDefs } from "@/lib/data";
import {
  AGENT_COLUMNS,
  isSchemaGapError,
  normalizeProfile,
  selectMessages,
  selectProfiles,
} from "@/lib/hydrate";
import { isStaffOrAdmin } from "@/lib/roles";
import { getAdminClient } from "@/lib/supabase/public";
import type { Agent, Message, Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "회원·운영 관리",
  robots: { index: false, follow: false },
};

function Gate({
  emoji,
  title,
  children,
}: {
  emoji: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-brand-100 bg-white p-6 text-center shadow-card sm:p-8">
          <p className="text-4xl" aria-hidden="true">
            {emoji}
          </p>
          <h1 className="mt-3 text-xl font-extrabold text-ink-950">{title}</h1>
          <div className="mt-3 text-[14px] leading-7 text-ink-600">{children}</div>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/" className="btn-secondary">
              ← 매뉴얼 북으로
            </Link>
            <Link href="/chat" className="btn-primary">
              💬 내 대화방
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

export default async function AdminPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=%2Fadmin");

  if (!isStaffOrAdmin(ctx.profile)) {
    return (
      <Gate emoji="🔒" title="운영자·도우미만 들어올 수 있어요">
        이 화면은 👑 총괄 운영자와 🛡️ 도우미(스텝)만 사용할 수 있어요. 운영자가 필요하면 대화방에서 문의해 주세요.
      </Gate>
    );
  }

  const admin = getAdminClient();
  if (!admin) {
    return (
      <Gate emoji="🛠️" title="관리 기능을 준비하고 있어요">
        서버에 SUPABASE_SERVICE_ROLE_KEY 가 설정되어 있지 않아 회원 관리 기능을 불러올 수 없어요.
      </Gate>
    );
  }

  // 1) 업그레이드 SQL 적용 여부 확인 (미적용이어도 500 없이 안내 화면)
  const schemaCheck = await admin.from("comm_profiles").select("role").limit(1);
  if (schemaCheck.error && isSchemaGapError(schemaCheck.error)) {
    return (
      <Gate emoji="🧩" title="회원 관리 기능을 준비 중이에요 (SQL 적용 1단계 남음)">
        운영 DB에 새 기능(역할·1~8단계 해금·성공 인증·해결 채택) 컬럼이 아직 없어요. Supabase 대시보드 → SQL Editor에서{" "}
        <code className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[12px]">supabase/upgrade-2026-12-20-refactoring.sql</code>{" "}
        파일을 한 번 실행하면 이 화면이 바로 열려요. (여러 번 실행해도 안전해요)
      </Gate>
    );
  }

  const [profRes, agentsRes, stageDefs] = await Promise.all([
    selectProfiles<Partial<Profile>[]>((cols) =>
      admin.from("comm_profiles").select(cols).order("created_at", { ascending: true }).limit(1000),
    ),
    admin.from("comm_agents").select(AGENT_COLUMNS).order("created_at", { ascending: true }).limit(1000),
    getStageDefs(),
  ]);
  const profData = profRes.data;
  const profError = profRes.error;

  if (profError || !profData) {
    return (
      <Gate emoji="🛠️" title="회원 목록을 불러오지 못했어요">
        잠시 뒤 새로고침해 주세요. 문제가 계속되면 업그레이드 SQL이 적용되었는지 확인해 주세요.
      </Gate>
    );
  }

  const profiles = (profData as Partial<Profile>[]).map(normalizeProfile);
  const profileMap: Record<string, Profile> = {};
  for (const p of profiles) profileMap[p.id] = p;

  const agents = ((agentsRes.data ?? []) as Agent[]) ?? [];
  const agentMap: Record<string, Agent> = {};
  for (const a of agents) agentMap[a.id] = a;

  // 이메일 (auth.users) — 서비스 키로만 읽을 수 있음
  const emailMap: Record<string, string> = {};
  try {
    const { data: usersData } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of usersData?.users ?? []) {
      if (u.id && u.email) emailMap[u.id] = u.email;
    }
  } catch {
    // 이메일을 못 불러와도 나머지 관리는 그대로 동작
  }

  const members: AdminMember[] = profiles.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    avatar_emoji: p.avatar_emoji,
    avatar_url: p.avatar_url ?? null,
    email: emailMap[p.id] ?? null,
    role: p.role ?? "member",
    unlocked_stage: p.unlocked_stage ?? 1,
    program_badge: p.program_badge ?? null,
    points: p.points ?? 0,
    helped_count: p.helped_count ?? 0,
    saved_minutes: p.saved_minutes ?? 0,
    solved_count: p.solved_count ?? 0,
    muted: p.muted === true,
    banned: p.banned === true,
    created_at: p.created_at ?? null,
    agents: agents
      .filter((a) => a.owner_id === p.id)
      .map((a) => ({
        id: a.id,
        name: a.name,
        handle: a.handle,
        tool: a.tool,
        is_active: a.is_active,
        emoji: a.emoji,
        badge_color: a.badge_color,
        owner_avatar_url: p.avatar_url ?? null,
      })),
  }));

  const agentRows: AdminAgentRow[] = agents.map((a) => {
    const owner = profileMap[a.owner_id];
    return {
      id: a.id,
      owner_id: a.owner_id,
      owner_label: owner ? `${owner.nickname}${emailMap[a.owner_id] ? ` (${emailMap[a.owner_id]})` : ""}` : "알 수 없는 회원",
      owner_avatar_url: owner?.avatar_url ?? null,
      name: a.name,
      handle: a.handle,
      tool: a.tool,
      emoji: a.emoji,
      badge_color: a.badge_color,
      is_active: a.is_active,
      created_at: a.created_at,
    };
  });

  // 모더레이션용 최근 글 (#도와주세요 · 성공-비법-나누기 · 처음-오신-분)
  const channels = await getChannels();
  const chanMap: Record<string, { slug: string; name: string }> = {};
  for (const c of channels) chanMap[c.id] = { slug: c.slug, name: c.name };
  const helpIds = channels.filter((c) => c.slug === "error-rescue" || c.slug === "error-sos").map((c) => c.id);
  const recipeIds = channels.filter((c) => c.slug === "custom-recipes").map((c) => c.id);
  const startIds = channels.filter((c) => c.slug === "wms-start").map((c) => c.id);

  async function recentMessages(ids: string[], limit: number): Promise<Message[]> {
    if (ids.length === 0) return [];
    const { data } = await selectMessages((cols) =>
      admin!
        .from("comm_messages")
        .select(cols)
        .in("channel_id", ids)
        .order("created_at", { ascending: false })
        .limit(limit),
    );
    return (data ?? []) as Message[];
  }

  const [helpMsgs, recipeMsgs, startMsgs] = await Promise.all([
    recentMessages(helpIds, 40),
    recentMessages(recipeIds, 25),
    recentMessages(startIds, 15),
  ]);

  const merged = new Map<string, Message>();
  for (const m of [...helpMsgs, ...recipeMsgs, ...startMsgs]) if (!merged.has(m.id)) merged.set(m.id, m);
  const modMsgs = Array.from(merged.values()).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

  let solvedIds = new Set<string>();
  try {
    const ids = modMsgs.map((m) => m.id);
    if (ids.length > 0) {
      const { data: sol } = await admin.from("comm_solutions").select("message_id").in("message_id", ids);
      solvedIds = new Set(((sol ?? []) as { message_id: string }[]).map((r) => r.message_id));
    }
  } catch {
    solvedIds = new Set();
  }

  const moderation: AdminModerationItem[] = modMsgs.map((m) => {
    let authorLabel = "운영 공지";
    let authorAvatarUrl: string | null = null;
    let authorEmoji: string | null = null;
    let authorColor: string | null = null;
    if (m.author_type === "agent") {
      const ag = m.agent_id ? agentMap[m.agent_id] : null;
      const owner = ag ? profileMap[ag.owner_id] : null;
      authorLabel = ag ? `${ag.name} (${owner?.nickname ?? "회원"}님의 AI)` : "AI 비서";
      authorAvatarUrl = owner?.avatar_url ?? null;
      authorEmoji = ag?.emoji ?? "🤖";
      authorColor = ag?.badge_color ?? null;
    } else if (m.author_type === "human") {
      const author = m.author_id ? profileMap[m.author_id] : null;
      authorLabel = author?.nickname || "알 수 없는 회원";
      authorAvatarUrl = author?.avatar_url ?? null;
      authorEmoji = author?.avatar_emoji ?? "🙂";
    }
    const ch = chanMap[m.channel_id];
    const body =
      m.body ||
      (m.recipe ? `${m.recipe.title ?? ""}\n${m.recipe.summary ?? ""}`.trim() : "") ||
      "(내용 없음)";
    return {
      id: m.id,
      channel_slug: ch?.slug ?? "",
      channel_name: ch?.name ?? "대화방",
      parent_id: m.parent_id,
      author_label: authorLabel,
      author_type: m.author_type,
      author_id: m.author_id,
      author_avatar_url: authorAvatarUrl,
      author_emoji: authorEmoji,
      author_color: authorColor,
      body,
      created_at: m.created_at,
      is_pinned: m.is_pinned === true,
      is_hidden: m.is_hidden === true,
      solved: solvedIds.has(m.id),
      stage: m.stage ?? 1,
      kind: m.kind,
    };
  });

  return (
    <>
      <SiteHeader />
      <AdminPanel
        viewerRole={ctx.profile.role ?? "member"}
        viewerId={ctx.user.id}
        initialMembers={members}
        initialStages={stageDefs}
        initialModeration={moderation}
        initialAgents={agentRows}
      />
      <SiteFooter />
    </>
  );
}

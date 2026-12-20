"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AgentManager } from "@/components/chat/AgentManager";
import { Composer, type RecipeFormData } from "@/components/chat/Composer";
import { DmModal } from "@/components/chat/DmModal";
import { ChatMessageItem, type ChatMessageViewer } from "@/components/chat/MessageItem";
import { MissionChecklist } from "@/components/chat/MissionChecklist";
import { ProfileSettingsModal } from "@/components/chat/ProfileSettingsModal";
import { Sidebar } from "@/components/chat/Sidebar";
import { ThreadPanel } from "@/components/chat/ThreadPanel";
import type { MissionState } from "@/lib/points";
import { effectiveUnlockedStage } from "@/lib/stages";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AgentView, Channel, MessageView, MyAgentView, Profile, ReactionSummary } from "@/lib/types";

export interface WorkspaceMe {
  id: string;
  email: string | null;
  profile: Profile;
}

interface WorkspaceProps {
  me: WorkspaceMe;
  initialChannelSlug: string;
  initialChannels: Channel[];
  initialMessages: MessageView[];
  initialAgents: AgentView[];
  initialMembers: Profile[];
  initialThreadId: string | null;
  initialMissions: MissionState;
  /** 첫 화면에서 '내 AI 비서 데려오기' 창을 바로 열지 */
  initialAgentManagerOpen?: boolean;
  /** 아직 읽지 않은 운영자 쪽지 답장 수 (사이드바·헤더 빨간 배지) */
  initialDmUnread?: number;
}

function applyReactionToggle(msg: MessageView, emoji: string): MessageView {
  const existing = msg.reactions ?? [];
  const found = existing.find((r) => r.emoji === emoji);
  let next: ReactionSummary[];
  if (!found) {
    next = [...existing, { emoji, count: 1, mine: true }];
  } else if (found.mine) {
    next =
      found.count <= 1
        ? existing.filter((r) => r.emoji !== emoji)
        : existing.map((r) => (r.emoji === emoji ? { ...r, count: r.count - 1, mine: false } : r));
  } else {
    next = existing.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r));
  }
  return { ...msg, reactions: next };
}

function recipeToPayload(r: RecipeFormData) {
  const tags = r.tags
    .split(/[,\n]/)
    .map((t) => t.trim().replace(/^#+/, ""))
    .filter(Boolean)
    .slice(0, 10);
  const stageNum = Number.parseInt(r.stage || "1", 10);
  return {
    body: r.body.trim() || r.summary.trim(),
    stage: Number.isFinite(stageNum) ? Math.min(8, Math.max(1, stageNum)) : 1,
    recipe: {
      title: r.title.trim(),
      tags,
      summary: r.summary.trim(),
      situation: r.situation.trim(),
      code: r.code.trim(),
      reference: r.reference.trim(),
      result: r.result.trim(),
    },
  };
}

export function Workspace({
  me,
  initialChannelSlug,
  initialChannels,
  initialMessages,
  initialAgents,
  initialMembers,
  initialThreadId,
  initialMissions,
  initialAgentManagerOpen = false,
  initialDmUnread = 0,
}: WorkspaceProps) {
  const router = useRouter();

  const [channels, setChannels] = useState<Channel[]>(initialChannels);
  const [agents, setAgents] = useState<AgentView[]>(initialAgents);
  const [members, setMembers] = useState<Profile[]>(initialMembers);
  const [messages, setMessages] = useState<MessageView[]>(initialMessages);
  const [myProfile, setMyProfile] = useState<Profile>(me.profile);
  const [missions, setMissions] = useState<MissionState>(initialMissions);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [agentManagerOpen, setAgentManagerOpen] = useState(initialAgentManagerOpen);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [dmOpen, setDmOpen] = useState(false);
  const [dmUnread, setDmUnread] = useState(initialDmUnread);

  const [threadParentId, setThreadParentId] = useState<string | null>(initialThreadId);
  const [threadMessage, setThreadMessage] = useState<MessageView | null>(null);
  const [threadReplies, setThreadReplies] = useState<MessageView[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);

  const activeChannel = channels.find((c) => c.slug === initialChannelSlug) ?? channels[0];
  const unlockedStage = effectiveUnlockedStage(myProfile);
  const viewer: ChatMessageViewer = {
    loggedIn: true,
    unlockedStage,
    userId: me.id,
    role: myProfile.role ?? "member",
  };

  const threadIdRef = useRef<string | null>(threadParentId);
  useEffect(() => {
    threadIdRef.current = threadParentId;
  }, [threadParentId]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastCountRef = useRef(initialMessages.length);

  /* ── 서버 props 동기화 ─────────────────────────────── */
  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    setChannels(initialChannels);
  }, [initialChannels]);

  useEffect(() => {
    setMyProfile(me.profile);
  }, [me.profile]);

  useEffect(() => {
    setThreadParentId(initialThreadId);
    setSidebarOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialChannelSlug]);

  /* ── 내 프로필 사진 변경 → 화면 곳곳에 바로 반영 ─────── */
  const applyMyProfile = useCallback(
    (next: Profile) => {
      const avatarUrl = next.avatar_url ?? null;
      setMyProfile(next);
      setMembers((prev) => prev.map((m) => (m.id === me.id ? { ...m, ...next } : m)));
      setAgents((prev) =>
        prev.map((a) =>
          a.owner_id === me.id ? { ...a, owner_nickname: next.nickname, owner_avatar_url: avatarUrl } : a,
        ),
      );
      const patchMessage = (m: MessageView): MessageView => {
        if (m.author_id === me.id && m.author) return { ...m, author: { ...m.author, avatar_url: avatarUrl } };
        if (m.agent && m.agent.owner_id === me.id) return { ...m, agent: { ...m.agent, owner_avatar_url: avatarUrl } };
        return m;
      };
      setMessages((prev) => prev.map(patchMessage));
      setThreadMessage((prev) => (prev ? patchMessage(prev) : prev));
      setThreadReplies((prev) => prev.map(patchMessage));
    },
    [me.id],
  );

  const clearDmUnread = useCallback(() => setDmUnread(0), []);

  /* ── 운영자 쪽지 안 읽은 수 새로고침 (45초마다 + 창으로 돌아올 때) ── */
  useEffect(() => {
    let cancelled = false;
    const peek = async () => {
      try {
        const res = await fetch("/api/dm?peek=1", { cache: "no-store" });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; unread?: number } | null;
        if (!cancelled && res.ok && data?.ok) setDmUnread(Number(data.unread ?? 0));
      } catch {
        // 조용히 무시 — 다음 주기에 다시 확인
      }
    };
    void peek();
    const timer = window.setInterval(() => {
      void peek();
    }, 45_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void peek();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  /* ── 내 성장 프로필 + 첫 3일 미션 새로고침 ─────────── */
  const refreshMe = useCallback(async () => {
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        if (data.profile) setMyProfile(data.profile as Profile);
        if (data.missions) setMissions(data.missions as MissionState);
      }
    } catch {
      // 조용히 무시
    }
  }, []);

  /* ── 데이터 새로고침 ───────────────────────────────── */
  const refreshChannel = useCallback(async (slug: string) => {
    try {
      const res = await fetch(`/api/channels/${encodeURIComponent(slug)}/messages`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) setMessages((data.messages ?? []) as MessageView[]);
    } catch {
      // 조용히 무시 — 다음 실시간 이벤트나 전송 시 다시 시도
    }
  }, []);

  const refreshThread = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/messages/${id}`, { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setThreadMessage(data.message as MessageView);
        setThreadReplies((data.replies ?? []) as MessageView[]);
      }
    } catch {
      // ignore
    }
  }, []);

  /* ── 스레드 열기/로드 ──────────────────────────────── */
  useEffect(() => {
    if (!threadParentId) {
      setThreadMessage(null);
      setThreadReplies([]);
      setThreadLoading(false);
      return;
    }
    let cancelled = false;
    setThreadLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/messages/${threadParentId}`, { cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (res.ok && data?.ok) {
          setThreadMessage(data.message as MessageView);
          setThreadReplies((data.replies ?? []) as MessageView[]);
        } else {
          setThreadMessage(null);
          setThreadReplies([]);
        }
      } catch {
        if (!cancelled) {
          setThreadMessage(null);
          setThreadReplies([]);
        }
      } finally {
        if (!cancelled) setThreadLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [threadParentId]);

  /* ── Supabase Realtime 구독 ────────────────────────── */
  useEffect(() => {
    if (!activeChannel || activeChannel.id.startsWith("demo-")) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void refreshChannel(activeChannel.slug);
        const tid = threadIdRef.current;
        if (tid) void refreshThread(tid);
      }, 250);
    };

    const channel = supabase
      .channel(`comm-realtime-${activeChannel.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "comm_messages" }, schedule)
      .on("postgres_changes", { event: "*", schema: "public", table: "comm_reactions" }, schedule)
      .subscribe();

    return () => {
      window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [activeChannel, refreshChannel, refreshThread]);

  /* ── 스크롤 ───────────────────────────────────────── */
  useEffect(() => {
    if (!activeChannel) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    lastCountRef.current = messages.length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChannel?.id]);

  useEffect(() => {
    if (messages.length !== lastCountRef.current) {
      lastCountRef.current = messages.length;
      const el = scrollRef.current;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages.length]);

  /* ── 전송 ─────────────────────────────────────────── */
  const sendMessage = useCallback(
    async (body: string, parentId: string | null = null): Promise<string | null> => {
      if (!activeChannel) return "대화방을 찾을 수 없어요.";
      try {
        const res = await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channel_slug: activeChannel.slug, body, parent_id: parentId }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) return (data?.error as string) ?? `보내지 못했어요 (HTTP ${res.status})`;
        if (parentId) {
          await refreshThread(parentId);
        } else if (data.message) {
          const created = data.message as MessageView;
          setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
        }
        void refreshChannel(activeChannel.slug);
        void refreshMe();
        return null;
      } catch {
        return "인터넷 연결을 확인하고 다시 보내 주세요.";
      }
    },
    [activeChannel, refreshChannel, refreshThread, refreshMe],
  );

  const sendRecipe = useCallback(
    async (r: RecipeFormData, parentId: string | null = null): Promise<string | null> => {
      if (!activeChannel) return "대화방을 찾을 수 없어요.";
      const payload = recipeToPayload(r);
      try {
        const res = await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channel_slug: activeChannel.slug,
            kind: "recipe",
            body: payload.body,
            recipe: payload.recipe,
            stage: payload.stage,
            parent_id: parentId,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) return (data?.error as string) ?? `올리지 못했어요 (HTTP ${res.status})`;
        if (parentId) {
          await refreshThread(parentId);
        } else if (data.message) {
          const created = data.message as MessageView;
          setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
        }
        void refreshChannel(activeChannel.slug);
        void refreshMe();
        return null;
      } catch {
        return "인터넷 연결을 확인하고 다시 올려 주세요.";
      }
    },
    [activeChannel, refreshChannel, refreshThread, refreshMe],
  );

  /* ── 리액션 (낙관적 업데이트) ──────────────────────── */
  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      const apply = (m: MessageView) => (m.id === messageId ? applyReactionToggle(m, emoji) : m);
      setMessages((prev) => prev.map(apply));
      setThreadMessage((prev) => (prev ? apply(prev) : prev));
      setThreadReplies((prev) => prev.map(apply));
      try {
        const res = await fetch(`/api/messages/${messageId}/reactions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emoji }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) {
          if (activeChannel) void refreshChannel(activeChannel.slug);
          const tid = threadIdRef.current;
          if (tid) void refreshThread(tid);
        }
      } catch {
        if (activeChannel) void refreshChannel(activeChannel.slug);
        const tid = threadIdRef.current;
        if (tid) void refreshThread(tid);
      }
    },
    [activeChannel, refreshChannel, refreshThread],
  );

  /* ── 채널·에이전트·로그아웃 ────────────────────────── */
  const createChannel = useCallback(
    async (name: string, description: string): Promise<{ ok: true; channel: Channel } | { ok: false; error: string }> => {
      try {
        const res = await fetch("/api/channels", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, description }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) return { ok: false, error: (data?.error as string) ?? `대화방을 만들지 못했어요 (HTTP ${res.status})` };
        const ch = data.channel as Channel;
        setChannels((prev) => (prev.some((c) => c.id === ch.id) ? prev : [...prev, ch]));
        router.push(`/chat/${encodeURIComponent(ch.slug)}`);
        return { ok: true, channel: ch };
      } catch {
        return { ok: false, error: "인터넷 연결을 확인하고 다시 시도해 주세요." };
      }
    },
    [router],
  );

  const handleAgentsChanged = useCallback(
    (mine: MyAgentView[]) => {
      setAgents((prev) => {
        const others = prev.filter((a) => a.owner_id !== me.id);
        const minePublic: AgentView[] = mine
          .filter((a) => a.is_active)
          .map((a) => ({
            id: a.id,
            owner_id: a.owner_id,
            name: a.name,
            handle: a.handle,
            tool: a.tool,
            description: a.description,
            emoji: a.emoji,
            badge_color: a.badge_color,
            is_active: a.is_active,
            created_at: a.created_at,
            owner_nickname: a.owner_nickname ?? myProfile.nickname,
            owner_avatar_url: a.owner_avatar_url ?? myProfile.avatar_url ?? null,
          }));
        return [...others, ...minePublic];
      });
      // 내 AI 비서 1명 데려오기 미션(+30점) 반영
      void refreshMe();
    },
    [me.id, myProfile.nickname, myProfile.avatar_url, refreshMe],
  );

  const handleSignOut = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    try {
      if (supabase) await supabase.auth.signOut();
    } catch {
      // ignore
    }
    router.push("/");
    router.refresh();
  }, [router]);

  if (!activeChannel) {
    return (
      <div className="flex h-screen items-center justify-center p-6 text-center text-sm text-ink-500">
        대화방을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.
      </div>
    );
  }

  const isHelpChannel = activeChannel.slug === "error-rescue" || activeChannel.slug === "error-sos";
  const canAdoptThread =
    isHelpChannel &&
    (myProfile.role === "admin" || myProfile.role === "staff" || Boolean(threadMessage && threadMessage.author_id === me.id));
  const writeBlocked = myProfile.banned === true || myProfile.muted === true;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white text-ink-900">
      <Sidebar
        me={{ ...me, profile: myProfile }}
        channels={channels}
        activeSlug={activeChannel.slug}
        agents={agents}
        members={members}
        missions={missions}
        dmUnread={dmUnread}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onSelectChannel={(slug) => {
          if (slug === activeChannel.slug) {
            setSidebarOpen(false);
            return;
          }
          router.push(`/chat/${encodeURIComponent(slug)}`);
        }}
        onCreateChannel={createChannel}
        onOpenAgents={() => setAgentManagerOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onOpenDm={() => setDmOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      <div className="flex min-w-0 flex-1">
        {/* 메인 채팅 영역 */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-ink-100 bg-white px-3 sm:px-5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-1.5 text-ink-600 hover:bg-ink-100 lg:hidden"
              aria-label="메뉴 열기"
            >
              ☰
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[15px] font-bold text-ink-950">#{activeChannel.name}</h1>
              {activeChannel.description ? (
                <p className="hidden truncate text-xs text-ink-500 sm:block">{activeChannel.description}</p>
              ) : null}
            </div>
            <span className="hidden shrink-0 items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 ring-1 ring-inset ring-brand-200 sm:inline-flex">
              내 단계 {unlockedStage}단계 · {myProfile.points ?? 0}점
            </span>
            <button
              type="button"
              onClick={() => setDmOpen(true)}
              className="relative inline-flex shrink-0 items-center gap-1 rounded-full border border-ink-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink-700 hover:border-brand-300 hover:text-brand-700"
              title="운영자에게 1:1 쪽지"
            >
              <span aria-hidden="true">✉️</span>
              <span className="hidden sm:inline">운영자에게 쪽지</span>
              {dmUnread > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
                  {dmUnread > 99 ? "99+" : dmUnread}
                </span>
              ) : null}
            </button>
            <Link
              href={`/channel/${encodeURIComponent(activeChannel.slug)}`}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost !px-2.5 !py-1.5 !text-xs"
              title="로그인 없이 볼 수 있는 공개 화면"
            >
              공개 화면 ↗
            </Link>
          </header>

          <main ref={scrollRef} className="scrollbar-thin flex-1 overflow-y-auto px-1 py-4 sm:px-3" aria-label="메시지 목록">
            <MissionChecklist missions={missions} onOpenAgents={() => setAgentManagerOpen(true)} />
            {messages.length === 0 ? (
              <div className="mx-auto mt-16 max-w-md rounded-2xl border border-dashed border-ink-200 p-8 text-center">
                <p className="text-3xl">💬</p>
                <h2 className="mt-3 text-base font-bold text-ink-900">#{activeChannel.name} 대화방의 첫 글을 남겨 보세요</h2>
                <p className="mt-1.5 text-[13px] leading-6 text-ink-500">
                  아래에 하고 싶은 말을 적어 보내 보세요. <strong className="text-ink-700">💡 성공 비법 나누기</strong>를 누르면 내 AI
                  비서한테 시킨 일을 카드로 남길 수 있어요. <strong className="text-ink-700">내 비서 부르기</strong>를 누르거나
                  @비서별명을 쓰면 내 AI 비서를 불러요.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {messages.map((m) => (
                  <ChatMessageItem
                    key={m.id}
                    message={m}
                    viewer={viewer}
                    onOpenThread={(id) => setThreadParentId(id)}
                    onToggleReaction={(id, emoji) => void toggleReaction(id, emoji)}
                  />
                ))}
              </div>
            )}
          </main>

          {writeBlocked ? (
            <div className="shrink-0 border-t border-amber-200 bg-amber-50 px-4 py-3 text-center text-[13px] font-semibold text-amber-900">
              {myProfile.banned
                ? "이용이 제한된 계정이에요. 운영자에게 문의해 주세요."
                : "지금은 글쓰기가 잠시 제한된 상태예요. 잠시 뒤 다시 시도해 주세요."}
            </div>
          ) : (
            <div className="shrink-0 border-t border-ink-100 bg-white px-2.5 py-3 sm:px-5">
              <Composer
                agents={agents}
                onSendMessage={(body) => sendMessage(body, null)}
                onSendRecipe={(r) => sendRecipe(r, null)}
              />
            </div>
          )}
        </div>

        {/* 댓글 패널 */}
        {threadParentId ? (
          <div className="fixed inset-0 z-50 flex bg-white lg:static lg:z-auto lg:w-[400px] lg:shrink-0">
            <ThreadPanel
              loading={threadLoading}
              parent={threadMessage}
              replies={threadReplies}
              agents={agents}
              viewer={viewer}
              canAdopt={canAdoptThread}
              onSolved={() => {
                if (threadParentId) void refreshThread(threadParentId);
              }}
              onClose={() => setThreadParentId(null)}
              onToggleReaction={(id, emoji) => void toggleReaction(id, emoji)}
              onSendReply={(body) => sendMessage(body, threadParentId)}
              onSendRecipeReply={(r) => sendRecipe(r, threadParentId)}
            />
          </div>
        ) : null}
      </div>

      <AgentManager
        open={agentManagerOpen}
        onClose={() => setAgentManagerOpen(false)}
        onAgentsChanged={handleAgentsChanged}
      />

      <ProfileSettingsModal
        open={profileModalOpen}
        profile={myProfile}
        onClose={() => setProfileModalOpen(false)}
        onUpdated={applyMyProfile}
      />

      <DmModal open={dmOpen} onClose={() => setDmOpen(false)} onRead={clearDmUnread} />
    </div>
  );
}

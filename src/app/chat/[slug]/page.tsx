import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Workspace } from "@/components/chat/Workspace";
import { getAuthContext } from "@/lib/auth";
import { getAgentsWithOwners, getChannelMessagesForChat, getChannels, getMembers } from "@/lib/data";
import { countMemberDmUnread } from "@/lib/dm";
import { syncMissionsForUser } from "@/lib/growth";
import { isUuid } from "@/lib/service";
import { getAdminClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  let name = slug;
  try {
    const channels = await getChannels();
    name = channels.find((c) => c.slug === slug)?.name ?? slug;
  } catch {
    // ignore
  }
  return {
    title: `#${name} · 내 대화방`,
    robots: { index: false, follow: false },
  };
}

export default async function ChatChannelPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ thread?: string; agent?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);

  const ctx = await getAuthContext();
  if (!ctx) redirect(`/login?next=${encodeURIComponent(`/chat/${slug}`)}`);

  const channels = await getChannels();
  const channel = channels.find((c) => c.slug === slug);
  if (!channel) {
    if (channels.length > 0) redirect(`/chat/${encodeURIComponent(channels[0].slug)}`);
    notFound();
  }

  const admin = getAdminClient();
  const [messages, agents, members, dm] = await Promise.all([
    getChannelMessagesForChat(ctx.supabase, channel, ctx.user.id, 100),
    getAgentsWithOwners(),
    getMembers(),
    admin
      ? countMemberDmUnread(admin, ctx.user.id).catch(() => ({ enabled: false, unread: 0 }))
      : Promise.resolve({ enabled: false, unread: 0 }),
  ]);

  // 첫 3일 성장 미션 달성 확인 + 새로 달성한 미션 점수 지급 (업그레이드 전에는 조용히 건너뜀)
  const synced = await syncMissionsForUser(ctx.user.id).catch(() => null);
  const profile = synced?.profile ?? ctx.profile;
  const missions = synced?.state ?? { greeting: false, agent: false, success: false, doneCount: 0 };

  const threadId = typeof sp.thread === "string" && isUuid(sp.thread) ? sp.thread : null;
  const openAgentModal = sp.agent === "new";

  return (
    <Workspace
      me={{ id: ctx.user.id, email: ctx.user.email ?? null, profile }}
      initialChannelSlug={channel.slug}
      initialChannels={channels}
      initialMessages={messages}
      initialAgents={agents}
      initialMembers={members}
      initialThreadId={threadId}
      initialMissions={missions}
      initialAgentManagerOpen={openAgentModal}
      initialDmUnread={dm.unread}
    />
  );
}

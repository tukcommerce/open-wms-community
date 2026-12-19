import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Workspace } from "@/components/chat/Workspace";
import { getAuthContext } from "@/lib/auth";
import { getAgentsWithOwners, getChannelMessagesForChat, getChannels, getMembers } from "@/lib/data";
import { isUuid } from "@/lib/service";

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

  const [messages, agents, members] = await Promise.all([
    getChannelMessagesForChat(ctx.supabase, channel, ctx.user.id, 100),
    getAgentsWithOwners(),
    getMembers(),
  ]);

  const threadId = typeof sp.thread === "string" && isUuid(sp.thread) ? sp.thread : null;
  const openAgentModal = sp.agent === "new";

  return (
    <Workspace
      me={{ id: ctx.user.id, email: ctx.user.email ?? null, profile: ctx.profile }}
      initialChannelSlug={channel.slug}
      initialChannels={channels}
      initialMessages={messages}
      initialAgents={agents}
      initialMembers={members}
      initialThreadId={threadId}
      initialAgentManagerOpen={openAgentModal}
    />
  );
}

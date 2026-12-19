import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { getChannels } from "@/lib/data";
import { DEFAULT_CHANNEL_SLUG } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function ChatIndexPage() {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login?next=/chat");

  const channels = await getChannels();
  const first = channels.find((c) => c.slug === DEFAULT_CHANNEL_SLUG) ?? channels[0];
  redirect(`/chat/${encodeURIComponent(first?.slug ?? DEFAULT_CHANNEL_SLUG)}`);
}

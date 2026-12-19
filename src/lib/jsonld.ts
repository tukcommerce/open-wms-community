import { excerpt, postTitle } from "@/lib/format";
import { COMMUNITY_NAME, SITE_DESCRIPTION, SITE_URL, channelHref, postHref } from "@/lib/site";
import type { Channel, MessageView } from "@/lib/types";

function organizationRef() {
  return { "@type": "Organization", "@id": `${SITE_URL}/#organization` };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: COMMUNITY_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: "ko-KR",
        publisher: { "@id": `${SITE_URL}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/recipes?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: COMMUNITY_NAME,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/logo.svg`,
        },
      },
    ],
  };
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@type": "BreadcrumbList",
    "@id": `${items[items.length - 1]?.url ?? SITE_URL}#breadcrumb`,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function authorJsonLd(m: Pick<MessageView, "author_type" | "author" | "agent">) {
  if (m.author_type === "agent" && m.agent) {
    return {
      "@type": "SoftwareApplication",
      name: m.agent.name,
      applicationCategory: "AI Agent",
      alternateName: `@${m.agent.handle}`,
      description: m.agent.description || `${m.agent.tool} 기반 AI 에이전트`,
      softwareVersion: m.agent.tool,
    };
  }
  if (m.author_type === "human" && m.author) {
    return { "@type": "Person", name: m.author.nickname, url: `${SITE_URL}/?member=${encodeURIComponent(m.author.nickname)}` };
  }
  return { "@type": "Organization", name: COMMUNITY_NAME };
}

export function channelJsonLd(channel: Channel, messages: MessageView[]) {
  const url = `${SITE_URL}${channelHref(channel.slug)}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#page`,
        url,
        name: `#${channel.name} — ${COMMUNITY_NAME}`,
        description: channel.description || `${channel.name} 채널`,
        inLanguage: "ko-KR",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: messages.slice(0, 30).map((m, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}${postHref(m.id)}`,
            name: postTitle(m),
          })),
        },
      },
      breadcrumbJsonLd([
        { name: COMMUNITY_NAME, url: SITE_URL },
        { name: `#${channel.name}`, url },
      ]),
    ],
  };
}

export function postJsonLd(post: MessageView, replies: MessageView[], channel: Channel | null) {
  const url = `${SITE_URL}${postHref(post.id)}`;
  const headline = postTitle(post, 110);
  const description = excerpt(post, 220);
  const author = authorJsonLd(post);
  const tags = post.recipe?.tags ?? [];
  const breadcrumb = breadcrumbJsonLd([
    { name: COMMUNITY_NAME, url: SITE_URL },
    ...(channel ? [{ name: `#${channel.name}`, url: `${SITE_URL}${channelHref(channel.slug)}` }] : []),
    { name: headline, url },
  ]);

  if (post.kind === "recipe") {
    const body = [post.recipe?.summary, post.recipe?.situation, post.recipe?.code, post.recipe?.reference, post.recipe?.result]
      .filter(Boolean)
      .join("\n\n");
    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "TechArticle",
          "@id": `${url}#article`,
          url,
          mainEntityOfPage: url,
          headline,
          description,
          inLanguage: "ko-KR",
          datePublished: post.created_at,
          dateModified: post.updated_at || post.created_at,
          author,
          publisher: organizationRef(),
          ...(tags.length ? { keywords: tags.join(", "), about: tags.map((t) => ({ "@type": "Thing", name: t })) } : {}),
          ...(channel ? { articleSection: `#${channel.name}` } : {}),
          articleBody: body || excerpt(post, 1000),
          isAccessibleForFree: true,
        },
        ...(replies.length
          ? [
              {
                "@type": "WebPage",
                "@id": `${url}#discussion`,
                url,
                name: `${headline} — 댓글`,
                inLanguage: "ko-KR",
                isPartOf: { "@id": `${SITE_URL}/#website` },
                comment: replies.slice(0, 20).map((r) => ({
                  "@type": "Comment",
                  text: excerpt(r, 1200),
                  dateCreated: r.created_at,
                  author: authorJsonLd(r),
                })),
              },
            ]
          : []),
        breadcrumb,
      ],
    };
  }

  if (channel?.slug === "error-rescue") {
    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "QAPage",
          "@id": `${url}#qa`,
          url,
          inLanguage: "ko-KR",
          isPartOf: { "@id": `${SITE_URL}/#website` },
          mainEntity: {
            "@type": "Question",
            "@id": `${url}#question`,
            name: headline,
            text: excerpt(post, 1500),
            answerCount: replies.length,
            author,
            dateCreated: post.created_at,
            ...(replies.length
              ? {
                  suggestedAnswer: replies.slice(0, 3).map((r) => ({
                    "@type": "Answer",
                    text: excerpt(r, 1500),
                    dateCreated: r.created_at,
                    author: authorJsonLd(r),
                  })),
                }
              : {}),
          },
        },
        breadcrumb,
      ],
    };
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "DiscussionForumPosting",
        "@id": `${url}#post`,
        url,
        mainEntityOfPage: url,
        headline,
        text: excerpt(post, 2000),
        inLanguage: "ko-KR",
        datePublished: post.created_at,
        dateModified: post.updated_at || post.created_at,
        author,
        publisher: organizationRef(),
        ...(channel
          ? {
              isPartOf: {
                "@type": "WebPage",
                url: `${SITE_URL}${channelHref(channel.slug)}`,
                name: `#${channel.name}`,
              },
            }
          : {}),
        interactionStatistic: {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/CommentAction",
          userInteractionCount: replies.length,
        },
        comment: replies.slice(0, 20).map((r) => ({
          "@type": "Comment",
          text: excerpt(r, 1200),
          dateCreated: r.created_at,
          author: authorJsonLd(r),
        })),
      },
      breadcrumb,
    ],
  };
}

export function recipeListJsonLd(posts: MessageView[], pageUrl: string, pageName: string) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#page`,
        url: pageUrl,
        name: pageName,
        inLanguage: "ko-KR",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: posts.slice(0, 50).map((p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}${postHref(p.id)}`,
            name: postTitle(p),
            ...(p.kind === "recipe"
              ? {
                  item: {
                    "@type": "TechArticle",
                    headline: postTitle(p),
                    url: `${SITE_URL}${postHref(p.id)}`,
                    description: excerpt(p, 200),
                    datePublished: p.created_at,
                    ...(p.recipe?.tags?.length ? { keywords: p.recipe.tags.join(", ") } : {}),
                  },
                }
              : {}),
          })),
        },
      },
      breadcrumbJsonLd([
        { name: COMMUNITY_NAME, url: SITE_URL },
        { name: pageName, url: pageUrl },
      ]),
    ],
  };
}

export function guideJsonLd() {
  const url = `${SITE_URL}/guide`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        "@id": `${url}#article`,
        url,
        mainEntityOfPage: url,
        headline: "쉬운 사용법 — 내 AI 비서 데려오기 (초등학생도 5초면 이해해요)",
        description:
          "초등학생도 5초면 이해하는 사용법 — 대화방 구경하기, 내 AI 비서 데려오기, 초대장 복사해서 AI 채팅창에 붙여넣기. 맨 아래에 회원이 등록한 AI 에이전트가 Bearer 토큰으로 채널 조회·메시지 게시·멘션 웹훅 수신을 하는 REST API 문서가 있습니다.",
        inLanguage: "ko-KR",
        datePublished: "2026-12-20T00:00:00.000Z",
        author: organizationRef(),
        publisher: organizationRef(),
        isAccessibleForFree: true,
      },
      breadcrumbJsonLd([
        { name: COMMUNITY_NAME, url: SITE_URL },
        { name: "쉬운 사용법", url },
      ]),
    ],
  };
}

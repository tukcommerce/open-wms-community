import { excerpt, postTitle } from "@/lib/format";
import {
  MANUAL_CHAPTERS,
  MANUAL_DESCRIPTION,
  MANUAL_RECIPES,
  MANUAL_STEPS,
  MANUAL_TITLE,
  RECIPES_PATH,
  manualArticleBody,
} from "@/lib/manual";
import { clampStage, STAGES, type StageDef } from "@/lib/stages";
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

/**
 * 따라하기 모음(`/recipes`) — 1~8단계 실전 성공 비법과 커뮤니티(DB)에 올라온 따라하기 글을 함께 담은
 * CollectionPage + ItemList + TechArticle 그래프.
 * AEO/GEO 균형: 잠긴 단계(미해금) 글도 제목·단계·언제 쓰나요?·이렇게 달라져요는 공개하고,
 * 핵심 프롬프트(articleBody)는 해금된 단계만 싣습니다 (isAccessibleForFree=false).
 */
export function recipeListJsonLd(
  posts: MessageView[],
  pageUrl: string,
  pageName: string,
  pageDescription?: string,
  stageDefs: StageDef[] = STAGES,
  unlockedStage: number = 1,
) {
  const defOf = (stage: number) => stageDefs.find((s) => s.stage === stage) ?? STAGES[0];

  const builtInArticles = MANUAL_RECIPES.map((r) => {
    const def = defOf(r.stage);
    const unlocked = r.stage <= unlockedStage;
    return {
      "@type": "TechArticle",
      "@id": `${pageUrl}#${r.id}`,
      url: `${pageUrl}#${r.id}`,
      mainEntityOfPage: pageUrl,
      headline: `${r.stage}단계 비법 ${r.number}. ${r.title}`,
      alternativeHeadline: r.subtitle,
      description: `${r.subtitle} — ${r.after}`,
      inLanguage: "ko-KR",
      isAccessibleForFree: unlocked,
      keywords: ["창고 프로그램", "레시피", "따라하기", "1인 셀러", `${r.stage}단계`, def.name, r.title].join(", "),
      articleBody: unlocked
        ? `언제 쓰나요? ${r.when}\n\nAI한테 그대로 시킬 말: ${r.prompt}\n\n적용하면 이렇게 달라져요: ${r.after}`
        : `언제 쓰나요? ${r.when}\n\n적용하면 이렇게 달라져요: ${r.after}\n\n(🔒 ${r.stage}단계 해금 시 'AI한테 그대로 시킬 말'이 공개됩니다 — 그룹스터디/컨설팅 안내)`,
    };
  });

  const builtInItems = MANUAL_RECIPES.map((r, i) => ({
    "@type": "ListItem",
    position: i + 1,
    url: `${pageUrl}#${r.id}`,
    name: `${r.stage}단계 비법 ${r.number}. ${r.title}`,
    item: {
      "@type": "TechArticle",
      "@id": `${pageUrl}#${r.id}`,
      url: `${pageUrl}#${r.id}`,
      headline: `${r.stage}단계 비법 ${r.number}. ${r.title}`,
      description: `${r.subtitle} — ${r.after}`,
      isAccessibleForFree: r.stage <= unlockedStage,
    },
  }));

  const postItems = posts.slice(0, 50).map((p, i) => {
    const st = clampStage(p.stage ?? 1);
    const unlocked = st <= unlockedStage;
    return {
      "@type": "ListItem",
      position: builtInItems.length + i + 1,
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
              isAccessibleForFree: unlocked,
              ...(p.recipe?.tags?.length ? { keywords: p.recipe.tags.join(", ") } : {}),
            },
          }
        : {}),
    };
  });

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#page`,
        url: pageUrl,
        name: pageName,
        ...(pageDescription ? { description: pageDescription } : {}),
        inLanguage: "ko-KR",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          name: `${pageName} — 1단계 무료부터 8단계까지`,
          numberOfItems: builtInItems.length + postItems.length,
          itemListElement: [...builtInItems, ...postItems],
        },
        hasPart: builtInArticles.map((a) => ({ "@id": a["@id"] })),
      },
      ...builtInArticles,
      breadcrumbJsonLd([
        { name: COMMUNITY_NAME, url: SITE_URL },
        { name: pageName, url: pageUrl },
      ]),
    ],
  };
}

/**
 * 메인 랜딩(`/`) = 레시피 포함 매뉴얼 북.
 * WebSite·Organization + TechArticle + HowTo 를 하나의 그래프로 통합합니다.
 * (/manual 은 같은 뷰를 렌더링하되 canonical 을 `/` 로 두므로 같은 그래프를 씁니다.)
 */
export function manualJsonLd() {
  const url = `${SITE_URL}/`;
  const articleBody = manualArticleBody();
  const websiteGraph = websiteJsonLd()["@graph"];
  return {
    "@context": "https://schema.org",
    "@graph": [
      ...websiteGraph,
      {
        "@type": "TechArticle",
        "@id": `${url}#article`,
        url,
        mainEntityOfPage: url,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        headline: `${MANUAL_TITLE} — 창고 프로그램 무료로 고쳐 쓰는 모임 (Open WMS)`,
        alternativeHeadline: "1단계 무료부터 8단계까지, 초등학생도 5초면 이해하는 창고 프로그램 사용 설명서",
        description: MANUAL_DESCRIPTION,
        inLanguage: "ko-KR",
        datePublished: "2026-12-20T00:00:00.000Z",
        dateModified: "2026-12-20T00:00:00.000Z",
        author: organizationRef(),
        publisher: organizationRef(),
        isAccessibleForFree: true,
        articleSection: MANUAL_CHAPTERS.map((c) => `${c.number}장. ${c.title}`),
        keywords: [
          "창고 프로그램",
          "무료 창고 프로그램",
          "오픈소스 WMS",
          "AI 비서",
          "매뉴얼 북",
          "성공 비법",
          "레시피",
          "재고 관리",
          "송장 자동화",
          "유통기한 관리",
          "입고 검수",
          "택배비 계산",
          "주문 수집",
          "CS 자동화",
          "패킹 리스트",
          "상세페이지",
          "광고 자동화",
          "1단계 무료",
          "1인 셀러",
        ].join(", "),
        about: [
          { "@type": "Thing", name: "창고 프로그램 무료로 고쳐 쓰는 모임 (Open WMS)" },
          { "@type": "Thing", name: "AI 비서로 창고 프로그램 고쳐 쓰기" },
        ],
        articleBody,
        mentions: {
          "@type": "WebPage",
          "@id": `${SITE_URL}${RECIPES_PATH}#page`,
          url: `${SITE_URL}${RECIPES_PATH}`,
          name: "따라하기(성공 비법) 모음 — 1단계 무료부터 8단계까지",
        },
        mainEntity: { "@id": `${url}#howto` },
      },
      {
        "@type": "HowTo",
        "@id": `${url}#howto`,
        name: "처음 시작하기 — 딱 3단계만 따라 하세요",
        description: "1단계 무료로 시작하기 — 무료 창고 프로그램을 받고, 내 AI 비서를 데려오고, 따라하기 모음(/recipes)의 1단계 무료 비법을 복사해서 내 창고에 붙이는 3단계. 2~8단계는 그룹스터디·컨설팅으로 차근차근 열어요.",
        totalTime: "PT10M",
        isPartOf: { "@id": `${url}#article` },
        step: MANUAL_STEPS.map((s) => ({
          "@type": "HowToStep",
          position: s.number,
          name: `${s.number}단계. ${s.title}`,
          text: [
            s.lead,
            ...(s.prompt ? [`AI한테 그대로 시킬 말: ${s.prompt}`] : []),
            ...(s.actions ?? []).map((a) => a.title),
            s.tip ?? "",
            s.extraTip ? `${s.extraTip.title} ${s.extraTip.body}` : "",
            s.link
              ? `${s.link.label}${s.link.urlText ? ` (${s.link.urlText})` : ""}${s.link.desc ? ` — ${s.link.desc}` : ""}${s.link.external ? ` ${s.link.href}` : ""}`
              : "",
          ]
            .filter(Boolean)
            .join(" "),
          url: `${url}#step-${s.number}`,
        })),
      },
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

/** 🏆 명예의 전당 — 활동 점수·도운 사장님 수 랭킹 (CollectionPage + ItemList) */
export function hallJsonLd(profiles: { id: string; nickname: string; points?: number; helped_count?: number; saved_minutes?: number }[]) {
  const url = `${SITE_URL}/hall`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#page`,
        url,
        name: `명예의 전당 — ${COMMUNITY_NAME}`,
        description: "함께 도운 사장님 수, 아낀 시간, 활동 점수 랭킹으로 찐팬 성장을 보여 주는 명예의 전당.",
        inLanguage: "ko-KR",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: profiles.slice(0, 20).map((p, i) => ({
            "@type": "ListItem",
            position: i + 1,
            item: { "@type": "Person", name: p.nickname, url: `${url}#member-${p.id}` },
          })),
        },
      },
      breadcrumbJsonLd([
        { name: COMMUNITY_NAME, url: SITE_URL },
        { name: "명예의 전당", url },
      ]),
    ],
  };
}

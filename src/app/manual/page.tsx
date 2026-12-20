import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { ManualBook } from "@/components/ManualBook";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { manualJsonLd } from "@/lib/jsonld";
import { MANUAL_DESCRIPTION, MANUAL_SUBTITLE, MANUAL_TITLE } from "@/lib/manual";
import { COMMUNITY_NAME, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

const PAGE_TITLE = `${MANUAL_TITLE} — ${MANUAL_SUBTITLE} · ${COMMUNITY_NAME}`;
const PAGE_DESCRIPTION = `${MANUAL_DESCRIPTION} 1단계 무료(주문 수집 + CS 자동화 + 무료 창고 프로그램)로 시작 → 내 AI 비서 데려오기 → 따라하기 모음(/recipes)에서 1단계 무료 비법 복사해서 붙이기 → 막히면 #도와주세요 → 그룹스터디·컨설팅으로 8단계까지.`;

/**
 * 예전 매뉴얼 북 주소(`/manual`) — 외부 링크·PDF 안의 `#step-1` 같은 해시가
 * 깨지지 않도록 같은 매뉴얼 뷰를 그대로 렌더링하고, canonical 만 메인(`/`)으로 지정합니다.
 * (실전 성공 비법 7선은 `/recipes#recipe-1` 로 옮겼습니다.)
 */
export function generateMetadata(): Metadata {
  const url = `${SITE_URL}/`;
  return {
    title: { absolute: PAGE_TITLE },
    description: PAGE_DESCRIPTION,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      url,
      siteName: COMMUNITY_NAME,
      title: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
    },
    twitter: {
      card: "summary",
      title: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
    },
  };
}

export default function ManualAliasPage() {
  return (
    <>
      <JsonLd data={manualJsonLd()} />
      <SiteHeader />
      <ManualBook showBreadcrumb />
      <SiteFooter />
    </>
  );
}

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

export function generateMetadata(): Metadata {
  const url = `${SITE_URL}/`;
  return {
    title: { absolute: PAGE_TITLE },
    description: PAGE_DESCRIPTION,
    keywords: [
      "창고 프로그램",
      "무료 창고 프로그램",
      "오픈소스 WMS",
      "AI 비서",
      "매뉴얼 북",
      "성공 비법",
      "레시피",
      "주문 수집",
      "CS 자동화",
      "재고 관리",
      "패킹 리스트",
      "송장 자동화",
      "상세페이지",
      "광고 자동화",
      "1단계 무료",
      "유통기한 관리",
      "입고 검수",
      "택배비 계산",
      "1인 셀러",
      "쇼핑몰 셀러",
      "물류 자동화",
    ],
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

export default function HomePage() {
  return (
    <>
      <JsonLd data={manualJsonLd()} />
      <SiteHeader />
      <ManualBook />
      <SiteFooter />
    </>
  );
}

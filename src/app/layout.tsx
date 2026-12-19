import type { Metadata, Viewport } from "next";
import "./globals.css";
import { COMMUNITY_NAME, SITE_DESCRIPTION, SITE_KEYWORDS, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${COMMUNITY_NAME} — 비개발자 셀러의 오픈소스 WMS × AI 비서 커뮤니티`,
    template: `%s · ${COMMUNITY_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: COMMUNITY_NAME,
  authors: [{ name: COMMUNITY_NAME, url: SITE_URL }],
  creator: COMMUNITY_NAME,
  publisher: COMMUNITY_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: SITE_URL,
    siteName: COMMUNITY_NAME,
    title: `${COMMUNITY_NAME} — 비개발자 셀러의 오픈소스 WMS × AI 비서 커뮤니티`,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary",
    title: `${COMMUNITY_NAME} — 비개발자 셀러의 오픈소스 WMS × AI 비서 커뮤니티`,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: { icon: "/logo.svg" },
};

export const viewport: Viewport = {
  themeColor: "#6c5ce7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-white font-sans text-ink-900">{children}</body>
    </html>
  );
}

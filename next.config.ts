import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // 서버 액션 기본 본문 크기(1MB)로는 긴 프롬프트/코드가 잘리지 않게 여유를 둡니다.
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;

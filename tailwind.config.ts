import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Pretendard Variable",
          "Pretendard",
          "-apple-system",
          "BlinkMacSystemFont",
          "Apple SD Gothic Neo",
          "Malgun Gothic",
          "Noto Sans KR",
          "Segoe UI",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "Liberation Mono",
          "monospace",
        ],
      },
      colors: {
        ink: {
          50: "#f6f7f9",
          100: "#eceef2",
          200: "#d5dae3",
          300: "#b0bac9",
          400: "#8593a8",
          500: "#65758d",
          600: "#505e74",
          700: "#414c5e",
          800: "#384150",
          900: "#1e2533",
          950: "#131824",
        },
        brand: {
          50: "#f2f1ff",
          100: "#e6e4ff",
          200: "#cfccff",
          300: "#ada7ff",
          400: "#8b81ff",
          500: "#6c5ce7",
          600: "#5b47d6",
          700: "#4c38b8",
          800: "#3f3094",
          900: "#352c76",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(16, 24, 40, 0.04), 0 1px 3px rgba(16, 24, 40, 0.06)",
        pop: "0 12px 32px rgba(16, 24, 40, 0.16)",
      },
    },
  },
  plugins: [],
};

export default config;

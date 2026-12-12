import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { headers } from "next/headers";
import "./globals.css";
import "./mobile.css";

const plex = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-plex",
});

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3001";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;
  const title = "测试开发 × AI｜可操作的 AI 质量工程教程";
  const description = "从 AI 测试对象、评测数据到 RAG、Agent 与 CI 质量门禁，一步步完成可验证的测试开发任务。";
  return {
    title,
    description,
    icons: { icon: `${origin}/og.png`, shortcut: `${origin}/og.png` },
    openGraph: { title, description, type: "website", images: [{ url: `${origin}/og.png`, width: 1731, height: 909 }] },
    twitter: { card: "summary_large_image", title, description, images: [`${origin}/og.png`] },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN" className={plex.variable}><body>{children}</body></html>;
}

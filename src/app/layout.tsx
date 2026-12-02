import type { Metadata } from "next";
// 字型一律從 npm 套件本地載入：next/font/google 在主機 build 時會連 Google，
// 拿到 /l/font?kit= 格式的網址就讓 Turbopack 炸掉（2026-12-02 上線時撞到）。
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import localFont from "next/font/local";
import { Shell } from "@/components/shell";
import { WarningBanner } from "@/components/warning-banner";
import { loginUrlFor } from "@/config/auth";
import { getViewer } from "@/lib/session";
import "./globals.css";

const plusJakarta = localFont({
  src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2",
  variable: "--font-plus-jakarta-sans",
  weight: "200 800",
});

export const metadata: Metadata = {
  title: "T-Ledger 帳務",
  description: "TSchool 學生會數位服務：預算、帳目、保管、核銷與公開帳目",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const viewer = await getViewer();
  const warn = viewer?.perm.restriction === "warning";
  return (
    <html
      lang="zh-TW"
      className={`${GeistSans.variable} ${GeistMono.variable} ${plusJakarta.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Shell
          viewer={viewer ? { name: viewer.session.name || viewer.session.email, role: viewer.role } : null}
          loginUrl={loginUrlFor("/")}
          banner={warn ? <WarningBanner reason={viewer.perm.reason} until={viewer.perm.until} /> : undefined}
        >
          {children}
        </Shell>
      </body>
    </html>
  );
}

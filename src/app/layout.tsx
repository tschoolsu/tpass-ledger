import type { Metadata } from "next";
import { Geist, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Shell } from "@/components/shell";
import { WarningBanner } from "@/components/warning-banner";
import { loginUrlFor } from "@/config/auth";
import { getViewer } from "@/lib/session";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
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
      className={`${geistSans.variable} ${geistMono.variable} ${plusJakarta.variable} h-full antialiased`}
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

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "tpass-ui";
import type { Role } from "@/lib/ledger/types";

const NAV = [
  { href: "/", label: "總覽", internal: true },
  { href: "/ledger", label: "帳本", internal: true },
  { href: "/claims", label: "單據", internal: true },
  { href: "/custody", label: "保管", internal: true },
  { href: "/public", label: "公開帳目", internal: false },
];

export const ROLE_LABEL: Record<Role, string> = {
  finance: "財務",
  officer: "幹部",
  public: "公開",
};

export interface ShellViewer {
  name: string;
  role: Role;
}

const BTN =
  "flex h-9 items-center rounded-xl border-2 border-foreground bg-card px-3 text-sm font-bold shadow-[2px_2px_0_0_var(--color-foreground)] transition-all hover:-translate-y-0.5 hover:shadow-[3px_3px_0_0_var(--color-foreground)] active:translate-y-0 active:shadow-[1px_1px_0_0_var(--color-foreground)]";

/** 正式版外框。身分來自 server（JWT），沒有切換器。 */
export function Shell({
  viewer,
  loginUrl,
  banner,
  children,
}: {
  viewer: ShellViewer | null;
  loginUrl: string;
  banner?: React.ReactNode;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const isOfficer = viewer?.role === "finance" || viewer?.role === "officer";
  const nav = NAV.filter((n) => !n.internal || isOfficer);

  return (
    <>
      <header className="sticky top-0 z-50 border-b-2 border-foreground bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href={isOfficer ? "/" : "/public"} className="font-mono text-lg font-extrabold tracking-tight">
            T<span className="text-primary">-</span>Ledger
          </Link>
          <div className="ml-auto flex items-center gap-2">
            {viewer ? (
              <>
                <span className="hidden text-sm font-bold sm:inline">
                  {viewer.name}
                  <span className="ml-2 rounded-md border-2 border-foreground bg-card px-2 py-0.5 font-mono text-[11px]">
                    {ROLE_LABEL[viewer.role]}
                  </span>
                </span>
                <form method="post" action="/api/auth/logout">
                  <button type="submit" className={BTN}>
                    登出
                  </button>
                </form>
              </>
            ) : (
              <a href={loginUrl} className={BTN}>
                登入
              </a>
            )}
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {nav.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  "shrink-0 rounded-lg border-2 px-3 py-1 text-sm font-bold transition-colors",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-transparent hover:border-foreground",
                )}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {banner && <div className="mb-6">{banner}</div>}
        {children}
      </main>
    </>
  );
}

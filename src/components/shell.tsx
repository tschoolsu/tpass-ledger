"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "tpass-ui";
import { RotateCcw } from "lucide-react";
import { useLedger } from "./store";
import type { Role } from "@/lib/ledger/types";

const NAV = [
  { href: "/", label: "總覽" },
  { href: "/ledger", label: "帳本" },
  { href: "/claims", label: "單據" },
  { href: "/custody", label: "保管" },
  { href: "/public", label: "公開帳目" },
];

export const ROLE_LABEL: Record<Role, string> = {
  finance: "財務",
  president: "會長",
  member: "部員",
  public: "公開",
};

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { state, actor, setActorId, reset } = useLedger();
  const isPublic = actor === null;
  const nav = isPublic ? NAV.filter((n) => n.href === "/public") : NAV;

  return (
    <>
      <header className="sticky top-0 z-50 border-b-2 border-foreground bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href="/" className="font-mono text-lg font-extrabold tracking-tight">
            T<span className="text-primary">-</span>Ledger
          </Link>
          <span className="hidden rounded-md border-2 border-foreground bg-card px-2 py-0.5 font-mono text-[11px] font-bold sm:inline">
            {state.term.id} · 原型
          </span>
          <div className="ml-auto flex items-center gap-2">
            <label className="font-mono text-[11px] font-bold text-muted-foreground" htmlFor="actor">
              以此身分檢視
            </label>
            <select
              id="actor"
              value={actor?.id ?? ""}
              onChange={(e) => setActorId(e.target.value || null)}
              className="h-9 max-w-44 rounded-xl border-2 border-foreground bg-card px-2 text-sm font-bold shadow-[2px_2px_0_0_var(--color-foreground)]"
            >
              {state.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {ROLE_LABEL[p.role]}・{p.name}
                </option>
              ))}
              <option value="">公開（未登入）</option>
            </select>
            <button
              type="button"
              onClick={reset}
              title="重設示範資料"
              className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-foreground bg-card shadow-[2px_2px_0_0_var(--color-foreground)] transition-all hover:-translate-y-0.5 hover:shadow-[3px_3px_0_0_var(--color-foreground)] active:translate-y-0 active:shadow-[1px_1px_0_0_var(--color-foreground)]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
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
        {isPublic && !path.startsWith("/public") ? (
          <div className="rounded-2xl border-2 border-foreground bg-card p-8 text-center shadow-[4px_4px_0_0_var(--color-foreground)]">
            <p className="font-extrabold">這一頁需要登入 T-Pass。</p>
            <Link href="/public" className="mt-3 inline-block font-bold text-primary underline">
              看公開帳目 →
            </Link>
          </div>
        ) : (
          children
        )}
      </main>
    </>
  );
}

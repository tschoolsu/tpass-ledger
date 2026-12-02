"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLedger } from "@/components/store";

interface Action {
  href: string;
  title: string;
  desc: string;
}

export function QuickActions() {
  const { actor, readOnly } = useLedger();
  if (readOnly) return <p className="text-sm text-muted-foreground">舊學期只能檢視，不能新增單據或帳目。</p>;
  const actions: Action[] = [
    { href: "/claims?new=1", title: "我代墊了錢 → 做核銷單", desc: "花完了、有收據，申請把錢拿回來。" },
    { href: "/claims?new=1", title: "要花 1000 元以上 → 先申請", desc: "系統會依金額判斷走申請還是核銷。" },
  ];
  if (actor?.role === "finance") {
    actions.push(
      { href: "/ledger?new=entry", title: "記一筆帳", desc: "直接登錄收入或支出。" },
      { href: "/custody", title: "移交保管", desc: "錢與財物換人保管。" },
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {actions.map((a) => (
        <Link
          key={a.title}
          href={a.href}
          className="flex items-center gap-3 rounded-2xl border-2 border-foreground bg-card p-4 shadow-[4px_4px_0_0_var(--color-foreground)] transition-transform hover:-translate-y-0.5"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">{a.title}</span>
            <span className="block text-xs text-muted-foreground">{a.desc}</span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0" />
        </Link>
      ))}
    </div>
  );
}

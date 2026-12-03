"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "tpass-ui";
import { Bar, Empty, Money, NUM, Pill } from "@/components/ui";
import { entryAmount, lineSummary } from "@/lib/ledger/compute";
import { useLedger } from "@/components/store";
import type { Entry } from "@/lib/ledger/types";
import { PROOF_LABEL } from "./form";
import { lineLabel } from "@/lib/ledger/subjects";

function Proof({ e }: { e: Entry }) {
  if (e.proof === "none") return <Pill tone="rose">缺憑證</Pill>;
  const label = PROOF_LABEL[e.proof];
  return e.proofUrl ? (
    <a href={e.proofUrl} className="text-xs font-bold text-primary underline" target="_blank" rel="noreferrer">
      {label}
    </a>
  ) : (
    <span className="text-xs text-muted-foreground">{label}</span>
  );
}

function EntryList({ entries }: { entries: Entry[] }) {
  const { person } = useLedger();
  if (entries.length === 0) return <p className="text-xs text-muted-foreground">還沒有帳目。</p>;
  return (
    <ul className="divide-y divide-foreground/15 text-sm">
      {entries.map((e) => (
        <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
          <span className="text-xs tabular-nums text-muted-foreground">{e.date}</span>
          <span className="min-w-0 flex-1 font-bold">{e.title}</span>
          <Money value={e.direction === "income" ? entryAmount(e) : -entryAmount(e)} className={`${NUM} ml-auto w-24`} />
          <span className="text-xs">{person(e.handlerId)?.name}</span>
          <Proof e={e} />
          {e.claimId && (
            <Link href={`/claims#${e.claimId}`} className="text-xs font-bold text-primary underline">
              核銷單
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

function LineRow({ lineId }: { lineId: string }) {
  const { state } = useLedger();
  const [open, setOpen] = useState(false);
  const l = state.budget.find((x) => x.id === lineId)!;
  const s = lineSummary(state, lineId);
  const ams = state.amendments.filter((a) => a.lineId === lineId);
  const ents = state.entries.filter((e) => e.lineId === lineId);
  return (
    <div className="border-t border-foreground/15">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="grid w-full grid-cols-3 items-center gap-x-3 gap-y-1 px-3 py-2 text-left md:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))_minmax(0,1.2fr)]"
      >
        <span className="col-span-3 flex min-w-0 items-center gap-1 font-bold md:col-span-1">
          {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
          <span className="min-w-0">
            <span className="block text-xs font-medium text-muted-foreground">{l.category}</span>
            {lineLabel(l, state.departments)}
            {l.direction === "income" && <span className="ml-1.5 text-xs font-normal text-muted-foreground">收入</span>}
          </span>
        </span>
        <span className={`${NUM} text-xs md:text-sm`}>
          <span className="md:hidden">預算 </span>
          <Money value={s.budget} />
          {s.amended !== 0 && (
            <span className="block text-xs tabular-nums text-muted-foreground">
              期初 {s.planned.toLocaleString("en-US")}，修正 {s.amended > 0 ? "+" : ""}
              {s.amended.toLocaleString("en-US")}
            </span>
          )}
        </span>
        <span className={`${NUM} text-xs md:text-sm`}>
          <span className="md:hidden">實際 </span>
          <Money value={s.actual} />
        </span>
        <span className={`${NUM} text-xs md:text-sm`}>
          <span className="md:hidden">剩餘 </span>
          <Money value={s.remaining} alert={s.over} />
        </span>
        <span className="col-span-3 flex items-center gap-2 md:col-span-1">
          <span className="w-full max-w-28">
            <Bar rate={s.rate} />
          </span>
          <span className={cn("text-xs tabular-nums", s.over && "font-bold text-destructive")}>{Math.round(s.rate * 100)}%</span>
        </span>
      </button>
      {open && (
        <div className="space-y-3 bg-muted/40 px-3 py-3 text-foreground">
          <div>
            <div className="mb-1 text-xs font-medium text-muted-foreground">帳目</div>
            <EntryList entries={ents} />
          </div>
          <div>
            <div className="mb-1 text-xs font-medium text-muted-foreground">修正紀錄</div>
            {ams.length === 0 ? (
              <p className="text-xs text-muted-foreground">沒有修正。</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {ams.map((a) => (
                  <li key={a.id}>
                    <Money value={a.delta} signed className="font-bold" />　{a.reason}
                    <span className="text-muted-foreground">
                      　{a.approvedAt}
                      {a.ref ? `　${a.ref}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DeptBlock({ deptId }: { deptId: string }) {
  const { state } = useLedger();
  const d = state.departments.find((x) => x.id === deptId)!;
  const lines = state.budget.filter((l) => l.dept === deptId);
  if (lines.length === 0) return null;
  const sums = lines.filter((l) => l.direction === "expense").map((l) => lineSummary(state, l.id));
  const budget = sums.reduce((s, x) => s + x.budget, 0);
  const actual = sums.reduce((s, x) => s + x.actual, 0);
  const rate = budget > 0 ? actual / budget : actual > 0 ? 1 : 0;
  return (
    <section className="overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[4px_4px_0_0_var(--color-foreground)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-foreground bg-muted/50 px-3 py-2">
        <h2 className="text-lg font-extrabold">{d.name}</h2>
        <span className="text-xs">
          支出預算 <Money value={budget} />　實際 <Money value={actual} />
        </span>
        <span className="flex w-full items-center gap-2 sm:ml-auto sm:w-48">
          <span className="w-full">
            <Bar rate={rate} />
          </span>
          <span className="text-xs tabular-nums">{Math.round(rate * 100)}%</span>
        </span>
      </div>
      <div className="hidden grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))_minmax(0,1.2fr)] gap-x-3 px-3 py-1.5 text-xs text-muted-foreground md:grid">
        <span className="pl-5">科目</span>
        <span className="text-right">預算</span>
        <span className="text-right">實際</span>
        <span className="text-right">剩餘</span>
        <span>執行率</span>
      </div>
      {lines.map((l) => (
        <LineRow key={l.id} lineId={l.id} />
      ))}
    </section>
  );
}

export function BySubject({ deptIds }: { deptIds: string[] }) {
  const { state } = useLedger();
  const off = state.entries.filter((e) => !e.lineId && deptIds.includes(e.dept));
  return (
    <div className="space-y-5">
      {deptIds.map((id) => (
        <DeptBlock key={id} deptId={id} />
      ))}
      <section className="overflow-hidden rounded-2xl border-2 border-foreground bg-card shadow-[4px_4px_0_0_var(--color-foreground)]">
        <div className="flex items-center gap-3 border-b-2 border-foreground bg-muted/50 px-3 py-2">
          <h2 className="text-lg font-extrabold">預算外</h2>
          {off.length > 0 && <Pill tone="rose">{off.length} 筆未掛科目</Pill>}
        </div>
        <div className="px-3 py-2">
          {off.length === 0 ? <Empty>沒有預算外帳目。</Empty> : <EntryList entries={off} />}
        </div>
      </section>
    </div>
  );
}

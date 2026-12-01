"use client";

import { useLedger } from "@/components/store";
import { Section } from "@/components/ui";
import type { CustodyTransfer } from "@/lib/ledger/types";

/** 同一個 batchId 合成一列；最新的在前，取 10 列。 */
function group(list: CustodyTransfer[]): CustodyTransfer[][] {
  const sorted = list
    .map((c, i) => ({ c, i }))
    .sort((a, b) => b.c.date.localeCompare(a.c.date) || b.i - a.i)
    .map((x) => x.c);
  const rows: CustodyTransfer[][] = [];
  const byBatch = new Map<string, CustodyTransfer[]>();
  for (const c of sorted) {
    const existing = c.batchId ? byBatch.get(c.batchId) : undefined;
    if (existing) {
      existing.push(c);
      continue;
    }
    const row = [c];
    rows.push(row);
    if (c.batchId) byBatch.set(c.batchId, row);
  }
  return rows.slice(0, 10);
}

export function RecentTransfers() {
  const { state, person } = useLedger();
  const rows = group(state.custody);
  const targetName = (c: CustodyTransfer) =>
    c.target.kind === "fund"
      ? state.funds.find((f) => f.id === c.target.id)?.name
      : state.assets.find((a) => a.id === c.target.id)?.name;

  return (
    <Section title="最近移交紀錄">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">還沒有移交紀錄。</p>
      ) : (
        <ul className="divide-y divide-foreground/15 text-sm">
          {rows.map((r) => {
            const c = r[0];
            return (
              <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                <span className="text-xs tabular-nums text-muted-foreground">{c.date}</span>
                <b>{r.length > 1 ? `換屆移交 ${r.length} 項` : (targetName(c) ?? c.target.id)}</b>
                <span>
                  {person(c.fromId)?.name} → {person(c.toId)?.name}
                </span>
                {c.note && <span className="text-xs text-muted-foreground">{c.note}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

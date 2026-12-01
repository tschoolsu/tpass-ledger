"use client";

import { pendingAdvances, termTotals } from "@/lib/ledger/compute";
import { useLedger } from "@/components/store";
import { Money } from "@/components/ui";
import { FundChips } from "@/components/ledger/fund-chips";

export function StatusBar() {
  const { state } = useLedger();
  const balance = termTotals(state).balance;
  const owed = pendingAdvances(state).reduce((s, a) => s + a.amount, 0);
  return (
    <div className="space-y-3 rounded-2xl border-2 border-foreground bg-card p-3 sm:p-4">
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span>
          本學期結餘　<Money value={balance} alert={balance < 0} className="font-extrabold" />
        </span>
        <span>
          待撥代墊款　<Money value={owed} className="font-extrabold" />
        </span>
      </div>
      <FundChips />
    </div>
  );
}

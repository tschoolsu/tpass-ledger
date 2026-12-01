"use client";

import Link from "next/link";
import { fundBalance } from "@/lib/ledger/compute";
import { useLedger } from "@/components/store";
import { Money } from "@/components/ui";

/** 各存放位置餘額小 chip，點了到保管頁。 */
export function FundChips() {
  const { state } = useLedger();
  return (
    <div className="flex flex-wrap gap-2">
      {state.funds.map((f) => (
        <Link
          key={f.id}
          href="/custody"
          className="rounded-xl border-2 border-foreground bg-card px-2.5 py-1 text-xs font-bold shadow-[2px_2px_0_0_var(--color-foreground)]"
        >
          {f.name}　<Money value={fundBalance(state, f.id)} alert={fundBalance(state, f.id) < 0} />
        </Link>
      ))}
    </div>
  );
}

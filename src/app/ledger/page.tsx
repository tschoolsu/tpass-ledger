"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, cn } from "tpass-ui";
import { ArrowLeftRight, Pencil, Plus } from "lucide-react";
import { useLedger } from "@/components/store";
import { PageHeader } from "@/components/ui";
import { FundChips } from "@/components/ledger/fund-chips";
import { EntryForm } from "@/components/ledger/entry-form";
import { TransferForm } from "@/components/ledger/transfer-form";
import { AmendForm } from "@/components/ledger/amend-form";
import { BySubject } from "@/components/ledger/by-subject";
import { ByTime } from "@/components/ledger/by-time";

type Panel = "entry" | "amend" | "transfer" | null;
type View = "subject" | "time";

const ACTIONS: { key: Exclude<Panel, null>; label: string; icon: React.ReactNode }[] = [
  { key: "entry", label: "記一筆帳", icon: <Plus className="h-4 w-4" /> },
  { key: "amend", label: "修正預算", icon: <Pencil className="h-4 w-4" /> },
  { key: "transfer", label: "調撥", icon: <ArrowLeftRight className="h-4 w-4" /> },
];

function LedgerView() {
  const { state, actor } = useLedger();
  const params = useSearchParams();
  const isMember = actor?.role === "member";
  const isFinance = actor?.role === "finance";
  const [panel, setPanel] = useState<Panel>(isFinance && params.get("new") === "entry" ? "entry" : null);
  const [view, setView] = useState<View>("subject");

  const deptIds = state.departments.filter((d) => !isMember || d.id === actor.dept).map((d) => d.id);
  const close = () => setPanel(null);

  return (
    <>
      <PageHeader
        title="帳本"
        desc={isMember ? "只顯示你所屬部門。" : "期初預算是會員大會通過的；修正疊在上面，原數字不改。"}
      />
      <FundChips />

      {isFinance && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {ACTIONS.map((a) => (
              <Button
                key={a.key}
                type="button"
                size="sm"
                variant={panel === a.key ? "default" : "primary"}
                aria-expanded={panel === a.key}
                onClick={() => setPanel(panel === a.key ? null : a.key)}
              >
                {a.icon}
                {a.label}
              </Button>
            ))}
          </div>
          {panel && (
            <div className="rounded-2xl border-2 border-foreground bg-card p-3 shadow-[4px_4px_0_0_var(--color-foreground)] sm:p-4">
              {panel === "entry" && <EntryForm onDone={close} />}
              {panel === "amend" && <AmendForm onDone={close} />}
              {panel === "transfer" && <TransferForm onDone={close} />}
            </div>
          )}
        </div>
      )}

      <div role="tablist" className="mb-4 mt-6 flex gap-2">
        {(["subject", "time"] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cn(
              "rounded-xl border-2 border-foreground px-4 py-1.5 text-sm font-bold",
              view === v ? "bg-foreground text-[oklch(0.99_0_0)]" : "bg-card shadow-[2px_2px_0_0_var(--color-foreground)]",
            )}
          >
            {v === "subject" ? "依科目" : "依時間"}
          </button>
        ))}
      </div>

      {view === "subject" ? (
        <BySubject deptIds={deptIds} />
      ) : (
        <ByTime deptIds={deptIds} showTransfers={!isMember} />
      )}
    </>
  );
}

export default function LedgerPage() {
  return (
    <Suspense>
      <LedgerView />
    </Suspense>
  );
}

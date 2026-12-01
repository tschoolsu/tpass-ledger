"use client";

import { Card } from "tpass-ui";
import { ArrowRightLeft } from "lucide-react";
import { useLedger, TODAY } from "@/components/store";
import { Money, Pill } from "@/components/ui";
import { daysBetween, fundBalance } from "@/lib/ledger/compute";
import type { Fund, FundKind } from "@/lib/ledger/types";
import { FormPanel } from "@/components/ledger/form";
import { TransferForm } from "./transfer-form";

const KIND: Record<FundKind, { label: string; tone: "blue" | "green" | "orange" }> = {
  school_account: { label: "學校專戶", tone: "blue" },
  cash: { label: "現金", tone: "green" },
  grant: { label: "專款", tone: "orange" },
};

function FundCard({ fund }: { fund: Fund }) {
  const { state, actor, person } = useLedger();
  const canTransfer = actor?.role === "finance" || actor?.id === fund.custodianId;
  const left = fund.deadline ? daysBetween(TODAY, fund.deadline) : null;
  const lineName = (id: string) => state.budget.find((l) => l.id === id)?.item ?? id;

  return (
    <Card id={fund.id} className="scroll-mt-32 space-y-3 p-4 target:ring-4 target:ring-primary">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Pill tone={KIND[fund.kind].tone}>{KIND[fund.kind].label}</Pill>
          <h3 className="mt-1 text-lg font-extrabold">{fund.name}</h3>
          <p className="text-sm text-muted-foreground">保管人：{person(fund.custodianId)?.name}</p>
        </div>
        <div className="text-right">
          <div className="text-xs font-medium text-muted-foreground">餘額</div>
          <div className="text-2xl font-extrabold">
            <Money value={fundBalance(state, fund.id)} alert={fundBalance(state, fund.id) < 0} />
          </div>
        </div>
      </div>

      {fund.restrictedTo && (
        <div className="rounded-xl border border-foreground/15 bg-tone-orange-badge p-3 text-sm text-tone-orange-text">
          <div className="font-bold">只能用在：{fund.restrictedTo.map(lineName).join("、")}</div>
          {fund.deadline && left !== null && (
            <div>
              期限 <span className="tabular-nums">{fund.deadline}</span>，
              {left >= 0 ? `剩 ${left} 天` : `已逾期 ${-left} 天`}
            </div>
          )}
        </div>
      )}

      {canTransfer && (
        <FormPanel title="移交" icon={<ArrowRightLeft className="h-4 w-4" />}>
          {(close) => (
            <TransferForm target={{ kind: "fund", id: fund.id }} custodianId={fund.custodianId} onDone={close} />
          )}
        </FormPanel>
      )}
    </Card>
  );
}

export function MoneyTab() {
  const { state } = useLedger();
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {state.funds.map((f) => (
        <FundCard key={f.id} fund={f} />
      ))}
    </div>
  );
}

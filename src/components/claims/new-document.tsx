"use client";

import { useState } from "react";
import { Input, Select } from "tpass-ui";
import { useLedger } from "@/components/store";
import { Money } from "@/components/ui";
import { lineSummary, needsRequest, REQUEST_THRESHOLD } from "@/lib/ledger/compute";
import { Field } from "@/components/ledger/form";
import { SetupNeeded } from "@/components/setup-needed";
import { ClaimForm } from "./claim-form";
import { RequestForm } from "./request-form";
import { lineLabel } from "@/lib/ledger/subjects";

/** 先問金額與科目，再依金額自動分流到申請表或核銷表。 */
export function NewDocument({ onDone }: { onDone: () => void }) {
  const { state, actor } = useLedger();
  const [amount, setAmount] = useState("");
  const [lineId, setLineId] = useState("");
  if (!actor) return null;

  const lines = state.budget.filter((l) => l.direction === "expense");
  if (lines.length === 0) return <SetupNeeded what="預算科目" />;
  const sum = lineId ? lineSummary(state, lineId) : null;
  const n = Number(amount);
  const ready = n > 0 && lineId !== "";
  const limit = REQUEST_THRESHOLD.toLocaleString("en-US");

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="預估金額（元）" htmlFor="nd-amount">
          <Input id="nd-amount" type="number" min={1} step={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="預算科目" htmlFor="nd-line">
          <Select id="nd-line" value={lineId} onChange={(e) => setLineId(e.target.value)}>
            <option value="">選擇科目</option>
            {lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.category}／{lineLabel(l, state.departments)}
              </option>
            ))}
          </Select>
          {sum && (
            <p className="mt-1 text-xs">
              還剩 <Money value={sum.remaining} /> 元預算（預算 {sum.budget.toLocaleString("en-US")}）
              {ready && n > sum.remaining && <b className="ml-1 text-destructive">超過剩餘預算</b>}
            </p>
          )}
        </Field>
      </div>

      {ready &&
        (needsRequest(n) ? (
          <div className="space-y-3 border-t-2 border-dashed border-foreground/30 pt-4">
            <p className="text-sm font-bold">{limit} 元以上要先申請，核可後再支用。</p>
            <RequestForm lineId={lineId} amount={n} onDone={onDone} />
          </div>
        ) : (
          <div className="space-y-3 border-t-2 border-dashed border-foreground/30 pt-4">
            <p className="text-sm font-bold">小於 {limit} 元，花完直接報帳。</p>
            <ClaimForm lineId={lineId} onDone={onDone} />
          </div>
        ))}
    </div>
  );
}

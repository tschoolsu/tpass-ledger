"use client";

import { useState } from "react";
import { Button, Input, Select } from "tpass-ui";
import { useLedger } from "@/components/store";
import { Field, FormError } from "./form";
import { lineLabel } from "@/lib/ledger/subjects";

export function AmendForm({ onDone }: { onDone: () => void }) {
  const { state, run, pending } = useLedger();
  const [lineId, setLineId] = useState("");
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [ref, setRef] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!lineId) return setError("請選擇科目");
    const n = Number(delta);
    if (!Number.isInteger(n)) return setError("金額必須是整數");
    const err = await run("amendBudget", { lineId, delta: n, reason, ref: ref.trim() || undefined });
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="科目" htmlFor="am-line" className="sm:col-span-2">
        <Select id="am-line" value={lineId} onChange={(e) => setLineId(e.target.value)}>
          <option value="">選擇科目</option>
          {state.budget.map((l) => (
            <option key={l.id} value={l.id}>
              {state.departments.find((d) => d.id === l.dept)?.name}・{l.category}・{lineLabel(l, state.departments)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="增減金額（負數為刪減）" htmlFor="am-delta">
        <Input id="am-delta" inputMode="numeric" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="例：-500" />
      </Field>
      <Field label="出處（會議紀錄或案號）" htmlFor="am-ref">
        <Input id="am-ref" value={ref} onChange={(e) => setRef(e.target.value)} />
      </Field>
      <Field label="理由" htmlFor="am-reason" className="sm:col-span-2">
        <Input id="am-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <div className="space-y-3 sm:col-span-2">
        <FormError msg={error} />
        <Button type="submit" disabled={pending} variant="primary">
          送出修正
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { Button, Input, Select } from "tpass-ui";
import { useLedger } from "@/components/store";
import { fundBalance } from "@/lib/ledger/compute";
import { Money } from "@/components/ui";
import { Field, FormError } from "./form";

export function TransferForm({ onDone }: { onDone: () => void }) {
  const { state, run, pending } = useLedger();
  const [from, setFrom] = useState(state.funds[0]?.id ?? "");
  const [to, setTo] = useState(state.funds[1]?.id ?? state.funds[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("addTransfer", {
      fromFundId: from,
      toFundId: to,
      amount: Number(amount),
      note: note.trim() || undefined,
    });
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="從" htmlFor="tr-from">
        <Select id="tr-from" value={from} onChange={(e) => setFrom(e.target.value)}>
          {state.funds.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}（餘額 {fundBalance(state, f.id).toLocaleString("en-US")}）
            </option>
          ))}
        </Select>
      </Field>
      <Field label="到" htmlFor="tr-to">
        <Select id="tr-to" value={to} onChange={(e) => setTo(e.target.value)}>
          {state.funds.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="金額（元）" htmlFor="tr-amount">
        <Input id="tr-amount" type="number" min={1} step={1} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      </Field>
      <Field label="備註" htmlFor="tr-note">
        <Input id="tr-note" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <p className="text-xs text-muted-foreground sm:col-span-2">
        來源餘額 <Money value={fundBalance(state, from)} /> 元。專款不能調撥。
      </p>
      <div className="space-y-3 sm:col-span-2">
        <FormError msg={error} />
        <Button type="submit" disabled={pending} variant="primary">
          送出調撥
        </Button>
      </div>
    </form>
  );
}

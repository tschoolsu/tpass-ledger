"use client";

import { useState } from "react";
import { Button, Textarea } from "tpass-ui";
import { useLedger } from "@/components/store";
import { submitRequest } from "@/lib/ledger/actions";
import { Field, FormError } from "@/components/ledger/form";

/** 科目與金額已在上一步決定，這裡只問用途。 */
export function RequestForm({
  lineId,
  amount,
  onDone,
}: {
  lineId: string;
  amount: number;
  onDone: () => void;
}) {
  const { actor, run } = useLedger();
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!actor) return null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = run(submitRequest, { lineId, applicantId: actor!.id, amount, purpose });
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="用途" htmlFor="rq-purpose">
        <Textarea id="rq-purpose" rows={2} value={purpose} onChange={(e) => setPurpose(e.target.value)} required />
      </Field>
      <FormError msg={error} />
      <Button type="submit" variant="primary">
        送出申請 {amount.toLocaleString("en-US")} 元
      </Button>
    </form>
  );
}

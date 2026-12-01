"use client";

import { useState } from "react";
import { Button, Input, Select } from "tpass-ui";
import { Plus, Trash2 } from "lucide-react";
import { useLedger, TODAY } from "@/components/store";
import { Money } from "@/components/ui";
import { submitClaim } from "@/lib/ledger/actions";
import { claimTotal, needsRequest } from "@/lib/ledger/compute";
import type { ClaimItem, ProofKind } from "@/lib/ledger/types";
import { Field, FormError, PROOF_OPTIONS } from "@/components/ledger/form";

interface Row {
  key: number;
  title: string;
  unitPrice: string;
  qty: string;
  unit: string;
  proof: ProofKind;
  proofUrl: string;
}

let seq = 0;
const blank = (): Row => ({
  key: ++seq,
  title: "",
  unitPrice: "",
  qty: "1",
  unit: "式",
  proof: "receipt",
  proofUrl: "",
});

export function ClaimForm({
  lineId,
  requestId,
  onDone,
}: {
  lineId: string;
  requestId?: string;
  onDone: () => void;
}) {
  const { actor, run } = useLedger();
  const [spentAt, setSpentAt] = useState<string>(TODAY);
  const [rows, setRows] = useState<Row[]>(() => [blank()]);
  const [error, setError] = useState<string | null>(null);

  if (!actor) return null;

  const items: ClaimItem[] = rows.map((r) => ({
    title: r.title.trim(),
    unitPrice: Number(r.unitPrice),
    qty: Number(r.qty),
    unit: r.unit.trim() || "式",
    proof: r.proof,
    proofUrl: r.proofUrl.trim() || undefined,
  }));
  const total = claimTotal({ items: items.map((i) => ({ ...i, unitPrice: i.unitPrice || 0, qty: i.qty || 0 })) });

  const patch = (key: number, p: Partial<Row>) =>
    setRows(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = run(submitClaim, {
      lineId,
      requestId,
      applicantId: actor!.id,
      items,
      spentAt,
    });
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="單據日期" htmlFor="cl-date" className="max-w-xs">
        <Input id="cl-date" type="date" value={spentAt} onChange={(e) => setSpentAt(e.target.value)} required />
      </Field>

      <div className="space-y-3">
        {rows.map((r, idx) => (
          <div key={r.key} className="grid gap-2 rounded-xl border-2 border-foreground/40 p-3 sm:grid-cols-6">
            <Field label={`品名 ${idx + 1}`} className="sm:col-span-2">
              <Input aria-label={`品名 ${idx + 1}`} value={r.title} onChange={(e) => patch(r.key, { title: e.target.value })} required />
            </Field>
            <Field label="單價">
              <Input aria-label="單價" type="number" min={0} inputMode="numeric" value={r.unitPrice} onChange={(e) => patch(r.key, { unitPrice: e.target.value })} required />
            </Field>
            <Field label="數量">
              <Input aria-label="數量" type="number" min={1} inputMode="numeric" value={r.qty} onChange={(e) => patch(r.key, { qty: e.target.value })} required />
            </Field>
            <Field label="單位">
              <Input aria-label="單位" value={r.unit} onChange={(e) => patch(r.key, { unit: e.target.value })} />
            </Field>
            <Field label="憑證種類">
              <Select aria-label="憑證種類" value={r.proof} onChange={(e) => patch(r.key, { proof: e.target.value as ProofKind })}>
                {PROOF_OPTIONS.map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="憑證連結" className="sm:col-span-5">
              <Input aria-label="憑證連結" type="url" placeholder="https://" value={r.proofUrl} onChange={(e) => patch(r.key, { proofUrl: e.target.value })} />
            </Field>
            <div className="flex items-end justify-end">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={rows.length === 1}
                onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
                aria-label={`刪除明細 ${idx + 1}`}
              >
                <Trash2 className="h-4 w-4" />
                刪除
              </Button>
            </div>
          </div>
        ))}
        <Button type="button" size="sm" onClick={() => setRows([...rows, blank()])}>
          <Plus className="h-4 w-4" />
          新增明細
        </Button>
      </div>

      <p className="text-sm font-bold">
        合計：<Money value={total} /> 元
      </p>
      {!requestId && needsRequest(total) && (
        <p className="text-sm font-bold text-destructive">
          合計 1000 元以上，必須先有核可的支用申請。
        </p>
      )}
      <FormError msg={error} />
      <Button type="submit" variant="primary">
        送出核銷單
      </Button>
    </form>
  );
}

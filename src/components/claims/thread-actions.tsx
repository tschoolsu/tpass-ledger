"use client";

import { useState } from "react";
import { Button, Input, Select, Textarea } from "tpass-ui";
import { Check, X } from "lucide-react";
import { useLedger } from "@/components/store";
import { claimTotal, fundBalance } from "@/lib/ledger/compute";
import type { Claim, RejectReason, SpendRequest } from "@/lib/ledger/types";
import { Field, FormError } from "@/components/ledger/form";

export const REJECT_LABEL: Record<RejectReason, string> = {
  over_request: "超出申請額",
  incomplete: "資訊不實不全",
  no_proof: "無收據或發票",
  bad_proof: "憑證無法辨識或不合規",
  private_use: "物品私用或損毀",
};

export function RequestReview({ req, onDone }: { req: SpendRequest; onDone: () => void }) {
  const { run, pending } = useLedger();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function go(decision: "approve" | "reject") {
    const err = await run("reviewRequest", { requestId: req.id, decision, note });
    setError(err);
    if (!err) onDone();
  }

  return (
    <div className="space-y-3">
      <Field label="備註（駁回必填）">
        <Input aria-label="審核備註" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <FormError msg={error} />
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="primary" disabled={pending} onClick={() => go("approve")}>
          <Check className="h-4 w-4" />
          核可
        </Button>
        <Button type="button" size="sm" variant="destructive" disabled={pending} onClick={() => go("reject")}>
          <X className="h-4 w-4" />
          駁回
        </Button>
      </div>
    </div>
  );
}

export function ClaimReview({ claim, onDone }: { claim: Claim; onDone: () => void }) {
  const { run, pending } = useLedger();
  const total = claimTotal(claim);
  const [decision, setDecision] = useState<"approve" | "reject">("approve");
  const [amount, setAmount] = useState(String(total));
  const [reasons, setReasons] = useState<RejectReason[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const toggle = (r: RejectReason) =>
    setReasons(reasons.includes(r) ? reasons.filter((x) => x !== r) : [...reasons, r]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("reviewClaim", decision === "approve"
        ? { claimId: claim.id, decision, approvedAmount: Number(amount), note }
        : { claimId: claim.id, decision, rejectReasons: reasons, note },
    );
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex gap-2">
        <Button type="button" size="sm" variant={decision === "approve" ? "primary" : "default"} onClick={() => setDecision("approve")}>
          <Check className="h-4 w-4" />
          核可
        </Button>
        <Button type="button" size="sm" variant={decision === "reject" ? "destructive" : "default"} onClick={() => setDecision("reject")}>
          <X className="h-4 w-4" />
          駁回
        </Button>
      </div>
      {decision === "approve" ? (
        <Field label={`核可金額（明細合計 ${total.toLocaleString("en-US")} 元，可小於合計＝部分核銷）`}>
          <Input aria-label="核可金額" type="number" min={1} max={total} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </Field>
      ) : (
        <fieldset className="space-y-1">
          <legend className="mb-1 text-xs font-bold">駁回理由（可複選）</legend>
          {(Object.keys(REJECT_LABEL) as RejectReason[]).map((r) => (
            <label key={r} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={reasons.includes(r)} onChange={() => toggle(r)} />
              {REJECT_LABEL[r]}
            </label>
          ))}
        </fieldset>
      )}
      <Field label="備註">
        <Textarea aria-label="備註" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <FormError msg={error} />
      <Button type="submit" disabled={pending} variant={decision === "approve" ? "primary" : "destructive"}>
        {decision === "approve" ? "確認核可" : "確認駁回"}
      </Button>
    </form>
  );
}

/** 只列餘額足夠、且專款允許這個科目的存放位置。 */
export function Disburse({ claim, onDone }: { claim: Claim; onDone: () => void }) {
  const { state, run, pending } = useLedger();
  const amount = claim.approvedAmount ?? 0;
  const funds = state.funds.filter(
    (f) =>
      fundBalance(state, f.id) >= amount && (!f.restrictedTo || f.restrictedTo.includes(claim.lineId)),
  );
  const [payFundId, setPayFundId] = useState(funds[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);

  if (funds.length === 0) {
    return <p className="text-sm font-bold text-destructive">沒有餘額足夠的存放位置，先到帳本調撥。</p>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("disburseClaim", { claimId: claim.id, payFundId });
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="從哪個存放位置付款">
        <Select aria-label="付款存放位置" value={payFundId} onChange={(e) => setPayFundId(e.target.value)}>
          {funds.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}（餘額 {fundBalance(state, f.id).toLocaleString("en-US")} 元）
            </option>
          ))}
        </Select>
      </Field>
      <FormError msg={error} />
      <Button type="submit" disabled={pending} variant="primary">
        確認撥款 {amount.toLocaleString("en-US")} 元
      </Button>
    </form>
  );
}

"use client";

import { useState } from "react";
import { Card } from "tpass-ui";
import { ChevronDown, ChevronRight, ChevronUp } from "lucide-react";
import { useLedger } from "@/components/store";
import { Money, Pill } from "@/components/ui";
import { canPayout, canReview, claimTotal, type Stage, type Thread } from "@/lib/ledger/compute";
import { FormPanel, PROOF_LABEL } from "@/components/ledger/form";
import { ClaimForm } from "./claim-form";
import { ClaimReview, Disburse, REJECT_LABEL, RequestReview } from "./thread-actions";
import { lineLabel } from "@/lib/ledger/subjects";

const FULL_STEPS = ["申請", "核可", "核銷", "審核", "撥款"];

/** 目前停在完整 5 步的哪一格，以及那格是不是被駁回。 */
const POSITION: Record<Stage, { idx: number; bad?: boolean }> = {
  request_review: { idx: 1 },
  request_rejected: { idx: 1, bad: true },
  awaiting_claim: { idx: 2 },
  claim_review: { idx: 3 },
  claim_rejected: { idx: 3, bad: true },
  awaiting_payout: { idx: 4 },
  done: { idx: 5 },
};

function StepBar({ thread }: { thread: Thread }) {
  const offset = thread.request ? 0 : 2;
  const { idx, bad } = POSITION[thread.stage];
  const steps = FULL_STEPS.slice(offset);
  const cur = idx - offset;
  return (
    <ol className="flex flex-wrap items-center gap-1 text-xs font-bold" aria-label="進度">
      {steps.map((label, i) => {
        const isBad = bad && i === cur;
        const done = i < cur;
        const active = i === cur && !bad;
        return (
          <li key={label} className="flex items-center gap-1">
            <span
              className={
                "rounded-md border-2 border-foreground px-2 py-0.5 " +
                (isBad
                  ? "bg-destructive text-[oklch(0.99_0_0)]"
                  : done
                    ? "bg-primary text-[oklch(0.99_0_0)]"
                    : active
                      ? "bg-tone-orange-badge text-tone-orange-text"
                      : "bg-card text-muted-foreground")
              }
            >
              {label}
            </span>
            {i < steps.length - 1 && <ChevronRight className="h-3 w-3" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

/** 「輪到：」那一行的文字；mine＝輪到目前的使用者。 */
function turnLabel(stage: Stage, mine: boolean): string {
  if (stage === "done") return "已結案";
  if (stage === "request_rejected") return "申請已被駁回，結案";
  if (mine) return "你";
  switch (stage) {
    case "request_review":
    case "claim_review":
      return "秘書部審核";
    case "awaiting_claim":
    case "claim_rejected":
      return "申請人做核銷單";
    default:
      return "財務撥款";
  }
}

export function ThreadCard({ thread: t, mine }: { thread: Thread; mine: boolean }) {
  const { state, actor, person } = useLedger();
  const [open, setOpen] = useState(false);
  if (!actor) return null;

  const line = state.budget.find((l) => l.id === t.lineId);
  const claim = t.claim;
  const reviewable = canReview(state, actor.id, t.ownerId);
  const isOwner = actor.id === t.ownerId;
  const privileged = actor.role === "finance" || actor.role === "officer";
  const inReview = t.stage === "request_review" || t.stage === "claim_review" || t.stage === "awaiting_payout";
  const lines = claim?.items ?? [];
  const fundName = state.funds.find((f) => f.id === claim?.payFundId)?.name;

  return (
    <Card id={t.id} className="scroll-mt-32 space-y-3 p-4 target:ring-4 target:ring-primary">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-extrabold">{line && lineLabel(line, state.departments)}</div>
          <div className="text-xs text-muted-foreground">
            {person(t.ownerId)?.name}・<span className="tabular-nums">{t.since}</span>
          </div>
        </div>
        <div className="text-lg font-extrabold">
          <Money value={t.amount} /> 元
        </div>
      </div>

      <StepBar thread={t} />

      <p className="text-sm">
        <span className="text-muted-foreground">輪到：</span>
        <b className={mine ? "text-primary" : undefined}>{turnLabel(t.stage, mine)}</b>
      </p>

      {isOwner && privileged && inReview && (
        <p className="text-sm text-muted-foreground">迴避原則：不能審自己的單</p>
      )}

      {t.stage === "request_review" && t.request && reviewable && (
        <FormPanel title="審核申請">{(close) => <RequestReview req={t.request!} onDone={close} />}</FormPanel>
      )}
      {(t.stage === "awaiting_claim" || t.stage === "claim_rejected") && isOwner && (
        <FormPanel title="做核銷單">
          {(close) => <ClaimForm lineId={t.lineId} requestId={t.request?.id} onDone={close} />}
        </FormPanel>
      )}
      {t.stage === "claim_review" && claim && reviewable && (
        <FormPanel title="審核核銷">{(close) => <ClaimReview claim={claim} onDone={close} />}</FormPanel>
      )}
      {t.stage === "awaiting_payout" && claim && canPayout(state, actor.id, t.ownerId) && (
        <FormPanel title="撥款">{(close) => <Disburse claim={claim} onDone={close} />}</FormPanel>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex items-center gap-1 text-xs font-bold text-primary underline"
      >
        {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {open ? "收合明細" : "看明細、憑證與審核紀錄"}
      </button>

      {open && (
        <div className="space-y-3 border-t-2 border-dashed border-foreground/30 pt-3 text-sm">
          {t.request && (
            <p>
              <b>申請</b>：<Money value={t.request.amount} /> 元・{t.request.purpose}
              <span className="ml-1 text-xs text-muted-foreground">（{t.request.submittedAt}）</span>
              {t.request.reviewedAt && (
                <span className="block text-xs text-muted-foreground">
                  {person(t.request.reviewerId)?.name} 於 {t.request.reviewedAt}{" "}
                  {t.request.status === "approved" ? "核可" : "駁回"}
                  {t.request.reviewNote && `：${t.request.reviewNote}`}
                </span>
              )}
            </p>
          )}
          {claim && (
            <>
              <ul className="divide-y divide-foreground/15">
                {lines.map((it, i) => (
                  <li key={i} className="flex flex-wrap justify-between gap-x-3 py-1">
                    <span>
                      {it.title}
                      <span className="ml-2 text-xs tabular-nums text-muted-foreground">
                        {it.unitPrice.toLocaleString("en-US")}×{it.qty} {it.unit}
                      </span>
                    </span>
                    <span className="text-xs">
                      {it.proof === "none" ? (
                        <Pill tone="rose">缺憑證</Pill>
                      ) : it.proofUrl ? (
                        <a href={it.proofUrl} target="_blank" rel="noreferrer" className="font-bold text-primary underline">
                          {PROOF_LABEL[it.proof]}
                        </a>
                      ) : (
                        <span className="text-muted-foreground">{PROOF_LABEL[it.proof]}</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="font-bold">
                合計 <Money value={claimTotal(claim)} /> 元
                {claim.approvedAmount !== undefined && claim.approvedAmount !== claimTotal(claim) && (
                  <> ・核可 <Money value={claim.approvedAmount} /> 元</>
                )}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  單據日期 {claim.spentAt}・送出 {claim.submittedAt}
                </span>
              </p>
              {claim.status === "rejected" && (
                <p className="rounded-lg border border-foreground/15 bg-tone-rose-badge px-3 py-2 text-tone-rose-text">
                  退回理由：{claim.rejectReasons?.map((r) => REJECT_LABEL[r]).join("、")}
                  {claim.reviewNote && `。${claim.reviewNote}`}
                </p>
              )}
              {claim.status !== "rejected" && claim.reviewedAt && (
                <p className="text-xs text-muted-foreground">
                  {person(claim.reviewerId)?.name} 於 {claim.reviewedAt} 核可
                  {claim.reviewNote && `：${claim.reviewNote}`}
                </p>
              )}
              {claim.disbursedAt && (
                <p className="text-xs text-muted-foreground">
                  {claim.disbursedAt} 從「{fundName}」撥款
                </p>
              )}
            </>
          )}
          {!claim && <p className="text-xs text-muted-foreground">還沒有核銷單。</p>}
        </div>
      )}
    </Card>
  );
}

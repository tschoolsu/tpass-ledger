"use client";

import Link from "next/link";
import { useState } from "react";
import { Select } from "tpass-ui";
import { Empty, Money, NUM, Pill, TableWrap } from "@/components/ui";
import { runningLedger } from "@/lib/ledger/compute";
import { useLedger } from "@/components/store";
import type { Direction } from "@/lib/ledger/types";
import { PROOF_LABEL } from "./form";

export function ByTime({ deptIds, showTransfers }: { deptIds: string[]; showTransfers: boolean }) {
  const { state, person } = useLedger();
  const [fundId, setFundId] = useState("");
  const [direction, setDirection] = useState("");
  const rows = runningLedger(state, {
    fundId: fundId || undefined,
    direction: (direction || undefined) as Direction | undefined,
    ...(deptIds.length === 1 ? { dept: deptIds[0] } : {}),
  });
  const fundName = (id: string) => state.funds.find((f) => f.id === id)?.name ?? id;
  const lineName = (id: string) => state.budget.find((l) => l.id === id)?.item ?? id;

  return (
    <>
      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <Select aria-label="存放位置" value={fundId} onChange={(e) => setFundId(e.target.value)}>
          <option value="">全部存放位置</option>
          {state.funds.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </Select>
        <Select aria-label="收支" value={direction} onChange={(e) => setDirection(e.target.value)}>
          <option value="">收入與支出</option>
          <option value="income">只看收入</option>
          <option value="expense">只看支出</option>
        </Select>
      </div>

      {rows.length === 0 ? (
        <Empty>沒有符合條件的帳目。</Empty>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th>日期</th>
              <th>科目</th>
              <th>品項</th>
              <th className={NUM}>收入</th>
              <th className={NUM}>支出</th>
              <th className={NUM}>結餘</th>
              <th>存放位置</th>
              <th>負責人</th>
              <th>憑證</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ entry: e, signed, balance }) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap tabular-nums">{e.date}</td>
                <td className="whitespace-nowrap">{e.lineId ? lineName(e.lineId) : <Pill tone="rose">預算外</Pill>}</td>
                <td>
                  <div className="font-bold">{e.title}</div>
                  {e.claimId && (
                    <Link href={`/claims#${e.claimId}`} className="text-xs font-bold text-primary underline">
                      核銷單
                    </Link>
                  )}
                </td>
                <td className={NUM}>{signed > 0 ? <Money value={signed} /> : ""}</td>
                <td className={NUM}>{signed < 0 ? <Money value={-signed} /> : ""}</td>
                <td className={NUM}>
                  <Money value={balance} alert={balance < 0} />
                </td>
                <td className="whitespace-nowrap">{fundName(e.fundId)}</td>
                <td className="whitespace-nowrap">{person(e.handlerId)?.name}</td>
                <td className="whitespace-nowrap">
                  {e.proof === "none" ? (
                    <Pill tone="rose">缺憑證</Pill>
                  ) : e.proofUrl ? (
                    <a href={e.proofUrl} className="font-bold text-primary underline" target="_blank" rel="noreferrer">
                      {PROOF_LABEL[e.proof]}
                    </a>
                  ) : (
                    <span className="text-xs text-muted-foreground">{PROOF_LABEL[e.proof]}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      {showTransfers && state.transfers.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-2 text-sm font-extrabold">調撥紀錄</h2>
          <TableWrap>
            <thead>
              <tr>
                <th>日期</th>
                <th>從</th>
                <th>到</th>
                <th className={NUM}>金額</th>
                <th>經手人</th>
                <th>備註</th>
              </tr>
            </thead>
            <tbody>
              {[...state.transfers]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap tabular-nums">{t.date}</td>
                    <td>{fundName(t.fromFundId)}</td>
                    <td>{fundName(t.toFundId)}</td>
                    <td className={NUM}>
                      <Money value={t.amount} />
                    </td>
                    <td className="whitespace-nowrap">{person(t.operatorId)?.name}</td>
                    <td>{t.note}</td>
                  </tr>
                ))}
            </tbody>
          </TableWrap>
        </div>
      )}
    </>
  );
}

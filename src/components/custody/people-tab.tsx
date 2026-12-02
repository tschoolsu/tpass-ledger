"use client";

import { useState } from "react";
import { Button, Card, ConfirmDialog, Select } from "tpass-ui";
import { useLedger } from "@/components/store";
import { Money, Pill } from "@/components/ui";
import { custodyOf, fundBalance } from "@/lib/ledger/compute";
import type { Person } from "@/lib/ledger/types";
import { Field, FormError } from "@/components/ledger/form";
import { STATUS } from "./asset-forms";

function HandoverAll({ from, funds, assets }: { from: Person; funds: number; assets: number }) {
  const { state, run, pending } = useLedger();
  const candidates = state.people.filter((p) => p.id !== from.id && p.role !== "public");
  const [toId, setToId] = useState(candidates[0]?.id ?? "");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const to = candidates.find((p) => p.id === toId);

  async function go() {
    const err = await run("handoverAll", { fromId: from.id, toId });
    setError(err);
    setConfirm(false);
  }

  return (
    <div className="space-y-2 border-t-2 border-dashed border-foreground/30 pt-3">
      <Field label="全部移交給">
        <div className="flex flex-wrap gap-2">
          <Select aria-label={`${from.name} 的全部移交對象`} value={toId} onChange={(e) => setToId(e.target.value)} className="max-w-56">
            {candidates.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          <Button type="button" size="sm" onClick={() => setConfirm(true)} disabled={!to || pending}>
            全部移交給…
          </Button>
        </div>
      </Field>
      <FormError msg={error} />
      <ConfirmDialog
        open={confirm}
        title="確認全部移交"
        description={`會把 ${from.name} 保管的 ${funds + assets} 項（錢 ${funds} 筆、財物 ${assets} 件）全部移交給 ${to?.name ?? ""}。`}
        confirmLabel={`移交 ${funds + assets} 項`}
        onConfirm={go}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}

export function PeopleTab() {
  const { state, actor, readOnly } = useLedger();
  const holders = state.people
    .map((p) => ({ p, ...custodyOf(state, p.id) }))
    .filter((h) => h.funds.length + h.assets.length > 0);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {holders.map(({ p, funds, assets }) => (
        <Card key={p.id} className="space-y-3 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-lg font-extrabold">{p.name}</h3>
            <span className="text-xs tabular-nums text-muted-foreground">
              錢 {funds.length}・財物 {assets.length}
            </span>
          </div>
          {funds.length > 0 && (
            <ul className="divide-y divide-foreground/15 text-sm">
              {funds.map((f) => (
                <li key={f.id} className="flex justify-between gap-3 py-1">
                  <span>{f.name}</span>
                  <Money value={fundBalance(state, f.id)} alert={fundBalance(state, f.id) < 0} />
                </li>
              ))}
            </ul>
          )}
          {assets.length > 0 && (
            <ul className="divide-y divide-foreground/15 text-sm">
              {assets.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-1">
                  <span>
                    {a.name}
                    <span className="ml-2 text-xs tabular-nums text-muted-foreground">
                      {a.qty} {a.unit}
                    </span>
                  </span>
                  <Pill tone={STATUS[a.status].tone}>{STATUS[a.status].label}</Pill>
                </li>
              ))}
            </ul>
          )}
          {actor?.role === "finance" && !readOnly && <HandoverAll from={p} funds={funds.length} assets={assets.length} />}
        </Card>
      ))}
    </div>
  );
}

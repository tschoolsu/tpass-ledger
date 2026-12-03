"use client";

import { useState } from "react";
import { Button, Input, Select } from "tpass-ui";
import { useLedger } from "@/components/store";
import type { FundKind } from "@/lib/ledger/types";
import { Field, FormError } from "@/components/ledger/form";
import { lineLabel } from "@/lib/ledger/subjects";

const KINDS: [FundKind, string][] = [
  ["school_account", "學校專戶"],
  ["cash", "現金"],
  ["grant", "專款"],
];

export function AddFundForm({ onDone }: { onDone: () => void }) {
  const { state, actor, run, pending } = useLedger();
  const people = state.people.filter((p) => p.role !== "public");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<FundKind>("school_account");
  const [custodianId, setCustodianId] = useState(actor?.id ?? people[0]?.id ?? "");
  const [lines, setLines] = useState<string[]>([]);
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState<string | null>(null);

  const toggle = (id: string) => setLines(lines.includes(id) ? lines.filter((x) => x !== id) : [...lines, id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("addFund", {
      name,
      kind,
      custodianId,
      restrictedTo: kind === "grant" && lines.length > 0 ? lines : undefined,
      deadline: kind === "grant" && deadline ? deadline : undefined,
    });
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
      <Field label="名稱" htmlFor="fd-name" className="sm:col-span-3">
        <Input id="fd-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="例：學校專戶（學輔處代管）" required />
      </Field>
      <Field label="種類" htmlFor="fd-kind">
        <Select id="fd-kind" value={kind} onChange={(e) => setKind(e.target.value as FundKind)}>
          {KINDS.map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="保管人" htmlFor="fd-custodian" className="sm:col-span-2">
        <Select id="fd-custodian" value={custodianId} onChange={(e) => setCustodianId(e.target.value)}>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>
      {kind === "grant" && (
        <>
          <fieldset className="space-y-1 sm:col-span-2">
            <legend className="mb-1 text-xs font-bold">限定只能支用到這些科目（可不選）</legend>
            {state.budget.length === 0 && <p className="text-xs text-muted-foreground">這個學期還沒有預算科目。</p>}
            {state.budget.map((l) => (
              <label key={l.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-primary" checked={lines.includes(l.id)} onChange={() => toggle(l.id)} />
                {l.category}／{lineLabel(l, state.departments)}
              </label>
            ))}
          </fieldset>
          <Field label="支用期限" htmlFor="fd-deadline">
            <Input id="fd-deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </Field>
        </>
      )}
      <div className="space-y-3 sm:col-span-3">
        <FormError msg={error} />
        <Button type="submit" variant="primary" disabled={pending}>
          新增存放位置
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { Button, Input, Select } from "tpass-ui";
import { useLedger } from "@/components/store";
import { transferCustody } from "@/lib/ledger/actions";
import { Field, FormError } from "@/components/ledger/form";

/** 單一項目（一筆錢或一件財物）的移交。 */
export function TransferForm({
  target,
  custodianId,
  onDone,
}: {
  target: { kind: "fund" | "asset"; id: string };
  custodianId: string;
  onDone: () => void;
}) {
  const { state, run } = useLedger();
  const candidates = state.people.filter((p) => p.id !== custodianId && p.role !== "public");
  const [toId, setToId] = useState(candidates[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = run(transferCustody, { target, toId, note });
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="新保管人">
          <Select aria-label="新保管人" value={toId} onChange={(e) => setToId(e.target.value)} required>
            {candidates.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="備註">
          <Input aria-label="移交備註" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <FormError msg={error} />
      <Button type="submit" variant="primary">
        確認移交
      </Button>
    </form>
  );
}

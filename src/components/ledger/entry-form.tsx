"use client";

import { useState } from "react";
import { Button, Input, Select } from "tpass-ui";
import { useLedger } from "@/components/store";
import { Money } from "@/components/ui";
import type { Direction, ProofKind } from "@/lib/ledger/types";
import { Field, FormError, PROOF_OPTIONS } from "./form";
import { lineLabel } from "@/lib/ledger/subjects";

export function EntryForm({ onDone }: { onDone: () => void }) {
  const { state, actor, run, pending, today } = useLedger();
  const [date, setDate] = useState<string>(today);
  const [direction, setDirection] = useState<Direction>("expense");
  const [lineId, setLineId] = useState("");
  const [dept, setDept] = useState(state.departments[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("式");
  const [fundId, setFundId] = useState(state.funds[0]?.id ?? "");
  const [handlerId, setHandlerId] = useState(actor?.id ?? state.people[0]?.id ?? "");
  const [proof, setProof] = useState<ProofKind>("receipt");
  const [proofUrl, setProofUrl] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const lines = state.budget.filter((l) => l.direction === direction);
  const subtotal = (Number(unitPrice) || 0) * (Number(qty) || 0);

  function pickLine(id: string) {
    setLineId(id);
    const l = state.budget.find((x) => x.id === id);
    if (l) setDept(l.dept);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("addEntry", {
      date,
      lineId: lineId || undefined,
      dept,
      title: title.trim(),
      unitPrice: Number(unitPrice),
      qty: Number(qty),
      unit: unit.trim() || "式",
      direction,
      fundId,
      handlerId,
      proof,
      proofUrl: proofUrl.trim() || undefined,
      note: note.trim() || undefined,
    });
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="日期" htmlFor="en-date">
        <Input id="en-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </Field>
      <Field label="收支" htmlFor="en-dir">
        <Select
          id="en-dir"
          value={direction}
          onChange={(e) => {
            setDirection(e.target.value as Direction);
            setLineId("");
          }}
        >
          <option value="expense">支出</option>
          <option value="income">收入</option>
        </Select>
      </Field>
      <Field label="預算科目（不選＝預算外）" htmlFor="en-line">
        <Select id="en-line" value={lineId} onChange={(e) => pickLine(e.target.value)}>
          <option value="">預算外</option>
          {lines.map((l) => (
            <option key={l.id} value={l.id}>
              {l.category}／{lineLabel(l, state.departments)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="部門" htmlFor="en-dept">
        <Select id="en-dept" value={dept} onChange={(e) => setDept(e.target.value)}>
          {state.departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="品項" htmlFor="en-title" className="sm:col-span-2">
        <Input id="en-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      </Field>
      <Field label="單價（元）" htmlFor="en-price">
        <Input id="en-price" type="number" min={0} step={1} inputMode="numeric" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} required />
      </Field>
      <Field label="數量" htmlFor="en-qty">
        <Input id="en-qty" type="number" min={1} step={1} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} required />
      </Field>
      <Field label="單位" htmlFor="en-unit">
        <Input id="en-unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
      </Field>
      <div className="flex items-end">
        <p className="text-sm font-bold">
          小計：<Money value={subtotal} /> 元
        </p>
      </div>
      <Field label="存放位置" htmlFor="en-fund">
        <Select id="en-fund" value={fundId} onChange={(e) => setFundId(e.target.value)}>
          {state.funds.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="負責人" htmlFor="en-handler">
        <Select id="en-handler" value={handlerId} onChange={(e) => setHandlerId(e.target.value)}>
          {state.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="憑證" htmlFor="en-proof">
        <Select id="en-proof" value={proof} onChange={(e) => setProof(e.target.value as ProofKind)}>
          {PROOF_OPTIONS.map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="憑證連結" htmlFor="en-url">
        <Input id="en-url" type="url" value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} placeholder="https://" />
      </Field>
      <Field label="備註" htmlFor="en-note" className="sm:col-span-2">
        <Input id="en-note" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="space-y-3 sm:col-span-2 lg:col-span-3">
        <FormError msg={error} />
        <Button type="submit" disabled={pending} variant="primary">
          新增帳目
        </Button>
      </div>
    </form>
  );
}

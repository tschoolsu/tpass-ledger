"use client";

import { useState } from "react";
import { Button, Input, Select } from "tpass-ui";
import { useLedger } from "@/components/store";
import { entryAmount } from "@/lib/ledger/compute";
import type { Asset, AssetStatus } from "@/lib/ledger/types";
import { Field, FormError } from "@/components/ledger/form";

export const STATUS: Record<AssetStatus, { label: string; tone: "green" | "blue" | "rose" | "gray" }> = {
  in_stock: { label: "在庫", tone: "green" },
  lent: { label: "借出", tone: "blue" },
  lost: { label: "遺失", tone: "rose" },
  disposed: { label: "報廢", tone: "gray" },
};
export const STATUS_OPTIONS = Object.keys(STATUS) as AssetStatus[];

export function AddAssetForm({ onDone }: { onDone: () => void }) {
  const { state, actor, run, pending } = useLedger();
  const people = state.people.filter((p) => p.role !== "public");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("器材");
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("個");
  const [location, setLocation] = useState("");
  const [custodianId, setCustodianId] = useState(actor?.id ?? people[0]?.id ?? "");
  const [status, setStatus] = useState<AssetStatus>("in_stock");
  const [entryId, setEntryId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const expenses = state.entries.filter((e) => e.direction === "expense").toSorted((a, b) => b.date.localeCompare(a.date));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const entry = state.entries.find((x) => x.id === entryId);
    const err = await run("addAsset", {
      name,
      category: category.trim() || "未分類",
      qty: Number(qty),
      unit: unit.trim() || "個",
      location: location.trim() || "未指定",
      custodianId,
      status,
      entryId: entryId || undefined,
      acquiredAt: entry?.date,
      note: note.trim() || undefined,
    });
    setError(err);
    if (!err) onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
      <Field label="名稱" htmlFor="as-name" className="sm:col-span-2">
        <Input id="as-name" value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Field label="類別" htmlFor="as-cat">
        <Input id="as-cat" value={category} onChange={(e) => setCategory(e.target.value)} />
      </Field>
      <Field label="數量" htmlFor="as-qty">
        <Input id="as-qty" type="number" min={1} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} required />
      </Field>
      <Field label="單位" htmlFor="as-unit">
        <Input id="as-unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
      </Field>
      <Field label="存放位置" htmlFor="as-loc">
        <Input id="as-loc" value={location} onChange={(e) => setLocation(e.target.value)} required />
      </Field>
      <Field label="保管人" htmlFor="as-cust">
        <Select id="as-cust" value={custodianId} onChange={(e) => setCustodianId(e.target.value)}>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="狀態" htmlFor="as-status">
        <Select id="as-status" value={status} onChange={(e) => setStatus(e.target.value as AssetStatus)}>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {STATUS[s].label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="來源帳目（選填）" htmlFor="as-entry" className="sm:col-span-2">
        <Select id="as-entry" value={entryId} onChange={(e) => setEntryId(e.target.value)}>
          <option value="">無</option>
          {expenses.map((x) => (
            <option key={x.id} value={x.id}>
              {x.date}・{x.title}・{entryAmount(x).toLocaleString("en-US")} 元
            </option>
          ))}
        </Select>
      </Field>
      <Field label="備註" htmlFor="as-note">
        <Input id="as-note" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="space-y-3 sm:col-span-3">
        <FormError msg={error} />
        <Button type="submit" disabled={pending} variant="primary">
          新增財物
        </Button>
      </div>
    </form>
  );
}

export function EditAssetForm({ asset }: { asset: Asset }) {
  const { run, pending } = useLedger();
  const [status, setStatus] = useState<AssetStatus>(asset.status);
  const [location, setLocation] = useState(asset.location);
  const [qty, setQty] = useState(String(asset.qty));
  const [note, setNote] = useState(asset.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("updateAsset", { id: asset.id, status, location, qty: Number(qty), note });
    setError(err);
    setSaved(!err);
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-4">
      <Field label="狀態">
        <Select aria-label="狀態" value={status} onChange={(e) => setStatus(e.target.value as AssetStatus)}>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {STATUS[s].label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="存放位置">
        <Input aria-label="存放位置" value={location} onChange={(e) => setLocation(e.target.value)} required />
      </Field>
      <Field label="數量">
        <Input aria-label="數量" type="number" min={1} inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} required />
      </Field>
      <Field label="備註">
        <Input aria-label="備註" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="space-y-2 sm:col-span-4">
        <FormError msg={error} />
        {saved && <p className="text-xs font-bold text-primary">已更新。</p>}
        <Button type="submit" disabled={pending} size="sm" variant="primary">
          儲存變更
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { Button, Input, Select } from "tpass-ui";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useLedger } from "@/components/store";
import type { Direction } from "@/lib/ledger/types";
import { Field, FormError } from "./form";

function AddDepartment() {
  const { run, pending } = useLedger();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("addDepartment", { name });
    setError(err);
    if (!err) setName("");
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <h3 className="text-sm font-extrabold">新增部門</h3>
      <Field label="部門名稱" htmlFor="sp-dept">
        <Input id="sp-dept" value={name} onChange={(e) => setName(e.target.value)} placeholder="例：秘書部" required />
      </Field>
      <FormError msg={error} />
      <Button type="submit" size="sm" variant="primary" disabled={pending}>
        新增部門
      </Button>
    </form>
  );
}

function AddBudgetLine() {
  const { state, run, pending } = useLedger();
  const [dept, setDept] = useState("");
  const [category, setCategory] = useState("");
  const [item, setItem] = useState("");
  const [direction, setDirection] = useState<Direction>("expense");
  const [planned, setPlanned] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (state.departments.length === 0) {
    return <p className="text-sm text-muted-foreground">先新增部門，才能新增預算科目。</p>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("addBudgetLine", {
      dept: dept || state.departments[0].id,
      category,
      item,
      direction,
      planned: Number(planned),
      note: note.trim() || undefined,
    });
    setError(err);
    if (!err) {
      setItem("");
      setPlanned("");
      setNote("");
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <h3 className="text-sm font-extrabold sm:col-span-2">新增預算科目</h3>
      <Field label="部門" htmlFor="sp-line-dept">
        <Select id="sp-line-dept" value={dept || state.departments[0].id} onChange={(e) => setDept(e.target.value)}>
          {state.departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="收／支" htmlFor="sp-line-dir">
        <Select id="sp-line-dir" value={direction} onChange={(e) => setDirection(e.target.value as Direction)}>
          <option value="expense">支出</option>
          <option value="income">收入</option>
        </Select>
      </Field>
      <Field label="類別" htmlFor="sp-line-cat">
        <Input id="sp-line-cat" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="例：活動支出費用" required />
      </Field>
      <Field label="款項" htmlFor="sp-line-item">
        <Input id="sp-line-item" value={item} onChange={(e) => setItem(e.target.value)} placeholder="例：耶誕活動" required />
      </Field>
      <Field label="期初金額（元）" htmlFor="sp-line-planned">
        <Input id="sp-line-planned" type="number" min={0} step={1} inputMode="numeric" value={planned} onChange={(e) => setPlanned(e.target.value)} required />
      </Field>
      <Field label="備註" htmlFor="sp-line-note">
        <Input id="sp-line-note" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <div className="space-y-3 sm:col-span-2">
        <FormError msg={error} />
        <Button type="submit" size="sm" variant="primary" disabled={pending}>
          新增預算科目
        </Button>
      </div>
    </form>
  );
}

/** 期初設定（財務）：部門、預算科目。還沒有任何預算科目時預設展開。存放位置在保管頁「錢」分頁。 */
export function SetupPanel() {
  const { state } = useLedger();
  // 使用者手動收合／展開之前，跟著「有沒有預算科目」走
  const [manual, setManual] = useState<boolean | null>(null);
  const open = manual ?? state.budget.length === 0;
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card p-3 shadow-[4px_4px_0_0_var(--color-foreground)] sm:p-4">
      <Button type="button" size="sm" variant={open ? "default" : "primary"} aria-expanded={open} onClick={() => setManual(!open)}>
        期初設定
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </Button>
      {open && (
        <div className="mt-4 space-y-6">
          <p className="text-xs text-muted-foreground">
            依序：新增部門 → 新增預算科目（期初金額是會員大會通過的數字）→ 到保管頁新增存放位置 → 記一筆「上屆餘款」收入。
          </p>
          <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
            <AddDepartment />
            <AddBudgetLine />
          </div>
        </div>
      )}
    </div>
  );
}

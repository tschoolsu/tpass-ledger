"use client";

import { useState } from "react";
import { Button, Input, Select } from "tpass-ui";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useLedger } from "@/components/store";
import type { Direction } from "@/lib/ledger/types";
import { SUBJECTS } from "@/lib/ledger/subjects";
import { Field, FormError } from "./form";

function AddDepartment() {
  const { run, pending } = useLedger();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("addDepartment", { name, code });
    setError(err);
    if (!err) {
      setName("");
      setCode("");
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <h3 className="text-sm font-extrabold">新增部門</h3>
      <Field label="部門名稱" htmlFor="sp-dept">
        <Input id="sp-dept" value={name} onChange={(e) => setName(e.target.value)} placeholder="例：數位部" required />
      </Field>
      <Field label="部門編號（科目的「款」）" htmlFor="sp-dept-code">
        <Input
          id="sp-dept-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="例：22（常設 1X、任務 2X、獨立委員會 3X）"
          inputMode="numeric"
          pattern="\d{2}"
          required
        />
      </Field>
      <FormError msg={error} />
      <Button type="submit" size="sm" variant="primary" disabled={pending}>
        新增部門
      </Button>
    </form>
  );
}

function DepartmentCodeRow({ id, name, code }: { id: string; name: string; code?: string }) {
  const { run, pending } = useLedger();
  const [value, setValue] = useState(code ?? "");
  const [error, setError] = useState<string | null>(null);
  const dirty = value.trim() !== (code ?? "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(await run("setDepartmentCode", { deptId: id, code: value }));
  }

  return (
    <form onSubmit={submit} className="space-y-1">
      <div className="flex items-center gap-2">
        <label htmlFor={`sp-code-${id}`} className="min-w-0 flex-1 truncate text-sm font-bold">
          {name}
          {!code && <span className="ml-1 text-xs font-medium text-destructive">未填編號</span>}
        </label>
        <Input
          id={`sp-code-${id}`}
          className="w-16"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode="numeric"
          pattern="\d{2}"
          placeholder="22"
          required
        />
        <Button type="submit" size="sm" disabled={pending || !dirty}>
          儲存
        </Button>
      </div>
      <FormError msg={error} />
    </form>
  );
}

/** 部門編號（科目的「款」）：補舊部門的編號或修改。 */
function DepartmentCodes() {
  const { state } = useLedger();
  if (state.departments.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-extrabold">部門編號</h3>
      {state.departments.map((d) => (
        <DepartmentCodeRow key={`${d.id}:${d.code ?? ""}`} id={d.id} name={d.name} code={d.code} />
      ))}
    </div>
  );
}

function AddBudgetLine() {
  const { state, run, pending } = useLedger();
  const [dept, setDept] = useState("");
  const [direction, setDirection] = useState<Direction>("expense");
  const [xiang, setXiang] = useState("");
  const [mu, setMu] = useState("");
  const [planned, setPlanned] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (state.departments.length === 0) {
    return <p className="text-sm text-muted-foreground">先新增部門，才能新增預算科目。</p>;
  }

  const groups = SUBJECTS[direction];
  const children = groups.find((g) => g.code === xiang)?.children ?? [];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = await run("addBudgetLine", {
      dept: dept || state.departments[0].id,
      direction,
      xiang,
      mu: mu || undefined,
      planned: Number(planned),
      note: note.trim() || undefined,
    });
    setError(err);
    if (!err) {
      setMu("");
      setPlanned("");
      setNote("");
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <h3 className="text-sm font-extrabold sm:col-span-2">新增預算科目</h3>
      <Field label="款（部門）" htmlFor="sp-line-dept">
        <Select id="sp-line-dept" value={dept || state.departments[0].id} onChange={(e) => setDept(e.target.value)}>
          {state.departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code ? `${d.name}（${d.code}）` : d.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="收／支" htmlFor="sp-line-dir">
        <Select
          id="sp-line-dir"
          value={direction}
          onChange={(e) => {
            setDirection(e.target.value as Direction);
            setXiang("");
            setMu("");
          }}
        >
          <option value="expense">歲出</option>
          <option value="income">歲入</option>
        </Select>
      </Field>
      <Field label="項" htmlFor="sp-line-xiang">
        <Select
          id="sp-line-xiang"
          value={xiang}
          onChange={(e) => {
            setXiang(e.target.value);
            setMu("");
          }}
          required
        >
          <option value="">請選擇</option>
          {groups.map((g) => (
            <option key={g.code} value={g.code}>
              {g.name}（{g.code}）
            </option>
          ))}
        </Select>
      </Field>
      <Field label="目（選填）" htmlFor="sp-line-mu">
        <Select id="sp-line-mu" value={mu} onChange={(e) => setMu(e.target.value)} disabled={children.length === 0}>
          <option value="">{children.length === 0 ? "這個項沒有目" : "不分目"}</option>
          {children.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}（{c.code}）
            </option>
          ))}
        </Select>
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
            依序：新增部門（含編號）→ 新增預算科目（項必填、目選填）（期初金額是會員大會通過的數字）→ 到保管頁新增存放位置 → 記一筆「上屆餘款」收入。
          </p>
          <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
            <div className="space-y-6">
              <AddDepartment />
              <DepartmentCodes />
            </div>
            <AddBudgetLine />
          </div>
        </div>
      )}
    </div>
  );
}

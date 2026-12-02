"use client";

import { useState, useTransition } from "react";
import { Button, Input } from "tpass-ui";
import { createTerm } from "@/app/actions";
import { Field, FormError } from "@/components/ledger/form";

/** 「114-2」→「114 學年度第二學期」；格式不對就空白。 */
function suggestName(id: string): string {
  const m = /^(\d{3})-([12])$/.exec(id.trim());
  return m ? `${m[1]} 學年度第${m[2] === "1" ? "一" : "二"}學期` : "";
}

/** 開學期（財務）。成功後 server 會重新渲染，呼叫端用 onDone 收合。 */
export function TermForm({ onDone }: { onDone?: () => void }) {
  const [pending, startTransition] = useTransition();
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        const err = await createTerm({ id, name: name.trim() || suggestName(id), start, end });
        setError(err);
        if (!err) onDone?.();
      } catch {
        setError("沒有權限或連線失敗，請重新整理後再試。");
      }
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      <Field label="學期代號（學年-學期）" htmlFor="tm-id">
        <Input id="tm-id" value={id} onChange={(e) => setId(e.target.value)} placeholder="例：114-2" required />
      </Field>
      <Field label="名稱" htmlFor="tm-name">
        <Input id="tm-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={suggestName(id) || "114 學年度第二學期"} />
      </Field>
      <Field label="開始日" htmlFor="tm-start">
        <Input id="tm-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
      </Field>
      <Field label="結束日" htmlFor="tm-end">
        <Input id="tm-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} required />
      </Field>
      <div className="space-y-3 sm:col-span-2">
        <FormError msg={error} />
        <Button type="submit" variant="primary" disabled={pending}>
          建立學期
        </Button>
      </div>
    </form>
  );
}

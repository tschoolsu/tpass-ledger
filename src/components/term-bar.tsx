"use client";

import { useState } from "react";
import { Button, Card } from "tpass-ui";
import { CalendarPlus, X } from "lucide-react";
import { useLedger } from "./store";
import { TermForm } from "./term-form";
import { TermSelect } from "./term-select";

/** 內部頁頁首：學期選單、財務的「開新學期」、舊學期提示。 */
export function TermBar() {
  const { state, terms, readOnly, actor } = useLedger();
  const [creating, setCreating] = useState(false);
  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <TermSelect terms={terms} value={state.term.id} />
        {actor?.role === "finance" && (
          <Button type="button" size="sm" variant={creating ? "default" : "primary"} aria-expanded={creating} onClick={() => setCreating(!creating)}>
            {creating ? <X className="h-4 w-4" /> : <CalendarPlus className="h-4 w-4" />}
            {creating ? "取消" : "開新學期"}
          </Button>
        )}
      </div>
      {creating && (
        <Card className="p-4">
          <TermForm onDone={() => setCreating(false)} />
        </Card>
      )}
      {readOnly && (
        <p className="rounded-xl border-2 border-foreground bg-tone-orange-bg px-3 py-2 text-sm font-bold text-tone-orange-text">
          這是舊學期，只能檢視。
        </p>
      )}
    </div>
  );
}

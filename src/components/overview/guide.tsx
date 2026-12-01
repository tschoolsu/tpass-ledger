"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

const STEPS = [
  "單筆小於 1000 元：花完直接做核銷單，不用先申請。",
  "1000 元以上：先送支用申請，核可後才能花；花完再做核銷單。",
  "核銷單附上收據或發票。秘書部 5 日內審完，核可後撥款還你。",
];

export function Guide() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border-2 border-dashed border-foreground/50 p-3 sm:p-4">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex items-center gap-1 font-bold"
      >
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        第一次用？
      </button>
      {open && (
        <ol className="mt-3 list-decimal space-y-1 pl-6 text-sm">
          {STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      )}
    </div>
  );
}

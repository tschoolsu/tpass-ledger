"use client";

import { useState } from "react";
import { Button, Label } from "tpass-ui";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { ProofKind } from "@/lib/ledger/types";
import { useLedger } from "@/components/store";

export const PROOF_LABEL: Record<ProofKind, string> = {
  invoice: "發票",
  receipt: "收據",
  school_receipt: "學校收據",
  none: "無憑證",
};

export const PROOF_OPTIONS = Object.entries(PROOF_LABEL) as [ProofKind, string][];

/** 表單欄位：標籤＋控制項。 */
export function Field({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor} className="mb-1 block text-xs font-bold">
        {label}
      </Label>
      {children}
    </div>
  );
}

export function FormError({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return (
    <p
      role="alert"
      className="rounded-lg border-2 border-foreground bg-tone-rose-badge px-3 py-2 text-sm font-bold text-tone-rose-text"
    >
      {msg}
    </p>
  );
}

/** 預設收合的表單區塊；展開時才掛載內容，收合後狀態自然重置。 */
export function FormPanel({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
}) {
  const { readOnly } = useLedger();
  const [open, setOpen] = useState(false);
  if (readOnly) return null;
  return (
    <div className="rounded-2xl border-2 border-foreground bg-card p-3 shadow-[4px_4px_0_0_var(--color-foreground)] sm:p-4">
      <Button
        type="button"
        size="sm"
        variant={open ? "default" : "primary"}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        {icon}
        {title}
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </Button>
      {open && <div className="mt-4">{children(() => setOpen(false))}</div>}
    </div>
  );
}

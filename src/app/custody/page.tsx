"use client";

import { useState } from "react";
import { cn } from "tpass-ui";
import { useLedger } from "@/components/store";
import { PageHeader } from "@/components/ui";
import { MoneyTab } from "@/components/custody/money-tab";
import { AssetsTab } from "@/components/custody/assets-tab";
import { PeopleTab } from "@/components/custody/people-tab";
import { RecentTransfers } from "@/components/custody/recent";

type Tab = "money" | "assets" | "people";
const TABS: { id: Tab; label: string }[] = [
  { id: "money", label: "錢" },
  { id: "assets", label: "財物" },
  { id: "people", label: "依保管人" },
];

export default function CustodyPage() {
  const { actor } = useLedger();
  const [tab, setTab] = useState<Tab>("money");
  if (!actor) return null;

  return (
    <>
      <PageHeader
        title="保管"
        desc="每一筆錢、每一件東西都要有一位保管人。換屆時用「依保管人」一次移交。"
      />
      <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto">
        {TABS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={cn(
              "shrink-0 rounded-lg border-2 px-3 py-1 text-sm font-bold",
              tab === x.id ? "border-foreground bg-foreground text-background" : "border-transparent hover:border-foreground",
            )}
          >
            {x.label}
          </button>
        ))}
      </div>
      {tab === "money" && <MoneyTab />}
      {tab === "assets" && <AssetsTab />}
      {tab === "people" && <PeopleTab />}
      <RecentTransfers />
    </>
  );
}

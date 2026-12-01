"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Card, cn } from "tpass-ui";
import { FilePlus, X } from "lucide-react";
import { useLedger } from "@/components/store";
import { Empty, PageHeader } from "@/components/ui";
import { canPayout, canReview, nextActor, threads, type Thread } from "@/lib/ledger/compute";
import { NewDocument } from "@/components/claims/new-document";
import { ThreadCard } from "@/components/claims/thread-card";

type Tab = "pending" | "active" | "done" | "all";
const TABS: { id: Tab; label: string }[] = [
  { id: "pending", label: "待我處理" },
  { id: "active", label: "進行中" },
  { id: "done", label: "已完成" },
  { id: "all", label: "全部" },
];

const isEnded = (t: Thread) => t.stage === "done" || t.stage === "request_rejected";

function ClaimsPage() {
  const { state, actor } = useLedger();
  const params = useSearchParams();
  const [creating, setCreating] = useState(() => params.get("new") === "1");
  const [sel, setSel] = useState<{ actorId: string; tab: Tab } | null>(null);
  if (!actor) return null;

  const all = threads(state).filter((t) => actor.role !== "member" || t.ownerId === actor.id);

  const isMine = (t: Thread) => {
    if (t.stage === "request_rejected") return false;
    const who = nextActor(state, t);
    if (who === "reviewer") return canReview(state, actor.id, t.ownerId);
    if (who === "owner") return t.ownerId === actor.id;
    if (who === "finance") return canPayout(state, actor.id, t.ownerId);
    return false;
  };

  const pendingCount = all.filter(isMine).length;
  const tab: Tab = sel && sel.actorId === actor.id ? sel.tab : pendingCount > 0 ? "pending" : "active";
  const shown = all.filter((t) =>
    tab === "pending" ? isMine(t) : tab === "active" ? !isEnded(t) : tab === "done" ? isEnded(t) : true,
  );
  const count = (id: Tab) =>
    id === "pending"
      ? pendingCount
      : id === "active"
        ? all.filter((t) => !isEnded(t)).length
        : id === "done"
          ? all.filter(isEnded).length
          : all.length;

  return (
    <>
      <PageHeader
        title="單據"
        desc={
          (actor.role === "member" ? "只顯示你自己的單。" : "") +
          "1000 元以上先申請，小於 1000 元直接核銷；審核期限 5 日，審核與撥款的人不能是申請人。"
        }
        action={
          <Button type="button" variant={creating ? "default" : "primary"} onClick={() => setCreating(!creating)} aria-expanded={creating}>
            {creating ? <X className="h-4 w-4" /> : <FilePlus className="h-4 w-4" />}
            {creating ? "取消新增" : "新增單據"}
          </Button>
        }
      />

      {creating && (
        <Card className="mb-6 p-4 sm:p-5">
          <NewDocument onDone={() => setCreating(false)} />
        </Card>
      )}

      <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto">
        {TABS.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            onClick={() => setSel({ actorId: actor.id, tab: x.id })}
            className={cn(
              "shrink-0 rounded-lg border-2 px-3 py-1 text-sm font-bold",
              tab === x.id ? "border-foreground bg-foreground text-background" : "border-transparent hover:border-foreground",
            )}
          >
            {x.label}
            <span className="ml-1 text-xs tabular-nums">{count(x.id)}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Empty>{tab === "pending" ? "沒有輪到你的單。" : "沒有單據。"}</Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((t) => (
            <ThreadCard key={t.id} thread={t} mine={isMine(t)} />
          ))}
        </div>
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ClaimsPage />
    </Suspense>
  );
}

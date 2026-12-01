"use client";

import { useLedger, TODAY } from "@/components/store";
import { todoFor } from "@/lib/ledger/compute";
import { Section } from "@/components/ui";
import { TodoList } from "@/components/overview/todo-list";
import { QuickActions } from "@/components/overview/quick-actions";
import { StatusBar } from "@/components/overview/status-bar";
import { Guide } from "@/components/overview/guide";

export default function OverviewPage() {
  const { state, actor } = useLedger();
  if (!actor) return null;
  const todos = todoFor(state, actor.id, TODAY);
  const pending = todos.filter((t) => t.urgency !== "info").length; // 「參考」不算待辦
  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
        {actor.name}，{pending > 0 ? `有 ${pending} 件事等你處理` : "目前沒有要你處理的事"}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">{state.term.name}</p>
      {todos.length > 0 && (
        <div className="mt-6">
          <TodoList todos={todos} />
        </div>
      )}
      <Section title="我要…">
        <QuickActions />
      </Section>
      <Section title="目前狀況">
        <StatusBar />
      </Section>
      <div className="mt-8">
        <Guide />
      </div>
    </>
  );
}

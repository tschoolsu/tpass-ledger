"use client";

import Link from "next/link";
import { cn } from "tpass-ui";
import type { Todo } from "@/lib/ledger/compute";

const GROUPS: { urgency: Todo["urgency"]; title: string }[] = [
  { urgency: "now", title: "現在處理" },
  { urgency: "soon", title: "這幾天" },
  { urgency: "info", title: "參考" },
];

function TodoCard({ todo }: { todo: Todo }) {
  const now = todo.urgency === "now";
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-2xl border-2 border-foreground p-3 shadow-[4px_4px_0_0_var(--color-foreground)] sm:p-4",
        now ? "border-l-[10px] bg-tone-rose-badge text-tone-rose-text" : "bg-card",
      )}
    >
      <div className="min-w-0 flex-1 basis-56">
        <div className="font-bold">{todo.title}</div>
        <div className="mt-0.5 text-xs opacity-80">{todo.detail}</div>
      </div>
      {/* 導覽用 Link 本身就好；樣式對齊 tpass-ui Button primary/sm，不在 <a> 裡再包 <button> */}
      <Link
        href={todo.href}
        className="inline-flex shrink-0 items-center justify-center rounded-xl border-2 border-foreground bg-primary px-3 py-1.5 text-sm font-bold text-primary-foreground shadow-[3px_3px_0_0_var(--color-foreground)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_0_var(--color-foreground)] active:translate-y-0 active:shadow-[2px_2px_0_0_var(--color-foreground)]"
      >
        {todo.cta}
      </Link>
    </div>
  );
}

export function TodoList({ todos }: { todos: Todo[] }) {
  return (
    <div className="space-y-6">
      {GROUPS.map((g) => {
        const items = todos.filter((t) => t.urgency === g.urgency);
        if (items.length === 0) return null;
        return (
          <section key={g.urgency}>
            <h2 className="mb-2 text-lg font-extrabold">{g.title}</h2>
            <div className="space-y-3">
              {items.map((t) => (
                <TodoCard key={t.key} todo={t} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

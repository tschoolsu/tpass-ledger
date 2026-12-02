"use client";

// 正式版：state 由 server 讀出後以 props 傳入，不在前端保存。
// 寫入呼叫 server action；成功後 revalidatePath 會帶著新的 props 重新渲染。
import { useCallback, useMemo, useTransition } from "react";
import { act } from "@/app/actions";
import type { ActionInput, ActionName } from "@/lib/ledger/actions";
import type { LedgerState, Term } from "@/lib/ledger/types";
import { Ctx, READONLY_MSG, type LedgerCtx } from "./store";
import { TermBar } from "./term-bar";

export interface ServerLedgerProps {
  state: LedgerState;
  actorId: string;
  today: string;
  readOnly: boolean;
  terms: Term[];
}

export function ServerLedgerProvider({
  state,
  actorId,
  today,
  readOnly,
  terms,
  children,
}: ServerLedgerProps & { children: React.ReactNode }) {
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    <N extends ActionName>(name: N, input: ActionInput<N>) =>
      new Promise<string | null>((resolve) => {
        if (readOnly) return resolve(READONLY_MSG);
        startTransition(async () => {
          try {
            resolve(await act(name, input, state.term.id));
          } catch {
            resolve("沒有權限或連線失敗，請重新整理後再試。");
          }
        });
      }),
    [readOnly, state.term.id],
  );

  const value = useMemo<LedgerCtx>(
    () => ({
      state,
      actor: state.people.find((p) => p.id === actorId) ?? null,
      today,
      readOnly,
      terms,
      pending,
      run,
      person: (id) => state.people.find((p) => p.id === id),
    }),
    [state, actorId, today, readOnly, terms, pending, run],
  );

  return (
    <Ctx.Provider value={value}>
      <TermBar />
      {children}
    </Ctx.Provider>
  );
}

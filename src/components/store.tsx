"use client";

// 前端共用的帳務 context：介面與 hook。實作有兩種：
// - ServerLedgerProvider（ledger-provider.tsx）：資料來自 server，寫入走 server action。
// - LocalLedgerProvider（scripts/artifact/local-store.tsx）：原型 artifact 用，資料放 localStorage。
import { createContext, useContext } from "react";
import type { ActionInput, ActionName } from "@/lib/ledger/actions";
import type { LedgerState, Person, Term } from "@/lib/ledger/types";

export interface LedgerCtx {
  state: LedgerState;
  actor: Person | null; // null＝未登入（公開）
  today: string;
  /** 舊學期：只能檢視，所有寫入都會被擋下。 */
  readOnly: boolean;
  terms: Term[];
  /** 寫入進行中（server 版）；本地版恆為 false。 */
  pending: boolean;
  /** 回傳錯誤訊息或 null。 */
  run: <N extends ActionName>(name: N, input: ActionInput<N>) => Promise<string | null>;
  person: (id: string | undefined) => Person | undefined;
}

export const READONLY_MSG = "這是舊學期，只能檢視。";

export const Ctx = createContext<LedgerCtx | null>(null);

export function useLedger(): LedgerCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLedger 必須在 LedgerProvider 內使用");
  return v;
}

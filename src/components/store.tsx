"use client";

// 原型用的前端狀態：資料放在瀏覽器（localStorage），身分用切換器模擬。
// 正式版改成 server action + Prisma，actions.ts 的純函式原封不動搬到 server 端呼叫。
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { LedgerState, Person } from "@/lib/ledger/types";
import { seed } from "@/lib/ledger/seed";

/** 原型固定的「今天」，讓逾期、到期警示和種子資料對得上。 */
export const TODAY = "2025-12-20";
// 資料結構改版就升版號，舊存檔直接作廢回到種子資料
const KEY = "tpass-ledger-proto-v2";

type Result = { state: LedgerState } | { error: string };
export type ActionFn<I> = (state: LedgerState, input: I, actorId: string, today: string) => Result;

interface Store {
  state: LedgerState;
  actor: Person | null; // null＝未登入（公開）
  setActorId: (id: string | null) => void;
  run: <I>(fn: ActionFn<I>, input: I) => string | null; // 回傳錯誤訊息或 null
  reset: () => void;
  person: (id: string | undefined) => Person | undefined;
}

const Ctx = createContext<Store | null>(null);

// 存檔的頂層欄位必須和目前的種子資料一致，否則視為舊結構，直接丟棄
const SHAPE = Object.keys(seed).sort().join(",");

function load(): { state: LedgerState; actorId: string | null } | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    return Object.keys(saved?.state ?? {}).sort().join(",") === SHAPE ? saved : null;
  } catch {
    return null;
  }
}

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const defaultActor = seed.people.find((p) => p.role === "finance")?.id ?? null;
  const [state, setState] = useState<LedgerState>(seed);
  const [actorId, setActorId] = useState<string | null>(defaultActor);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // 從 localStorage 還原只能在掛載後做（SSR 階段沒有 localStorage，先渲染種子資料）
    /* eslint-disable react-hooks/set-state-in-effect */
    const saved = load();
    if (saved) {
      setState(saved.state);
      setActorId(saved.actorId);
    }
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ state, actorId }));
    } catch {
      /* 私密視窗等情況存不了，原型照常運作 */
    }
  }, [state, actorId, loaded]);

  const run = useCallback(
    <I,>(fn: ActionFn<I>, input: I) => {
      if (!actorId) return "未登入不能操作";
      const r = fn(state, input, actorId, TODAY);
      if ("error" in r) return r.error;
      setState(r.state);
      return null;
    },
    [state, actorId],
  );

  const value = useMemo<Store>(
    () => ({
      state,
      actor: state.people.find((p) => p.id === actorId) ?? null,
      setActorId,
      run,
      reset: () => {
        setState(seed);
        setActorId(defaultActor);
      },
      person: (id) => state.people.find((p) => p.id === id),
    }),
    [state, actorId, run, defaultActor],
  );

  // 還原完成前不渲染，避免先閃一次種子資料的錯誤數字
  return <Ctx.Provider value={value}>{loaded ? children : null}</Ctx.Provider>;
}

export function useLedger(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLedger 必須在 LedgerProvider 內使用");
  return v;
}

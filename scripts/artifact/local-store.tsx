"use client";

// 原型 artifact 用：資料放在瀏覽器（localStorage），身分用切換器模擬，今天固定。
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ACTIONS, type ActionInput, type ActionName } from "@/lib/ledger/actions";
import { seed } from "@/lib/ledger/seed";
import type { LedgerState } from "@/lib/ledger/types";
import { Ctx, type LedgerCtx } from "@/components/store";

/** 原型固定的「今天」，讓逾期、到期警示和種子資料對得上。 */
export const PROTO_TODAY = "2025-12-20";
// 資料結構改版就升版號，舊存檔直接作廢回到種子資料
const KEY = "tpass-ledger-proto-v2";

type AnyAction = (
  s: LedgerState,
  input: unknown,
  actorId: string,
  today: string,
) => { state: LedgerState } | { error: string };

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

export interface LocalCtx extends LedgerCtx {
  setActorId: (id: string | null) => void;
  reset: () => void;
}

const LocalCtx = createContext<LocalCtx | null>(null);

export function useLocal(): LocalCtx {
  const v = useContext(LocalCtx);
  if (!v) throw new Error("useLocal 必須在 LocalLedgerProvider 內使用");
  return v;
}

export function LocalLedgerProvider({ children }: { children: React.ReactNode }) {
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
    async <N extends ActionName>(name: N, input: ActionInput<N>) => {
      if (!actorId) return "未登入不能操作";
      const r = (ACTIONS[name] as unknown as AnyAction)(state, input, actorId, PROTO_TODAY);
      if ("error" in r) return r.error;
      setState(r.state);
      return null;
    },
    [state, actorId],
  );

  const value = useMemo<LocalCtx>(
    () => ({
      state,
      actor: state.people.find((p) => p.id === actorId) ?? null,
      today: PROTO_TODAY,
      readOnly: false,
      terms: [state.term],
      pending: false,
      run,
      person: (id) => state.people.find((p) => p.id === id),
      setActorId,
      reset: () => {
        setState(seed);
        setActorId(defaultActor);
      },
    }),
    [state, actorId, run, defaultActor],
  );

  // 還原完成前不渲染，避免先閃一次種子資料的錯誤數字
  return (
    <LocalCtx.Provider value={value}>
      <Ctx.Provider value={value}>{loaded ? children : null}</Ctx.Provider>
    </LocalCtx.Provider>
  );
}

"use server";
// 所有寫入的唯一入口。流程：守門 → 交易內上鎖 → 讀出目前學期的 state → 跑 domain 純函式 → 寫回差異。
// 寫入目標是前端正在看的學期，但已結束的學期一律唯讀（server 端判斷，不信任前端）。
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireFinance, requireOfficer } from "@/lib/guard";
import { ACTIONS, type ActionName } from "@/lib/ledger/actions";
import type { LedgerState } from "@/lib/ledger/types";
import { upsertPerson } from "@/lib/persist/people";
import { loadState, saveDiff } from "@/lib/persist/repo";
import { termWritable, todayInTaipei } from "@/lib/today";

type AnyAction = (
  s: LedgerState,
  input: unknown,
  actorId: string,
  today: string,
) => { state: LedgerState } | { error: string };

const TX = { timeout: 15_000, maxWait: 5_000 };

export async function act(name: ActionName, input: unknown, termId: string): Promise<string | null> {
  const { session, role } = await requireOfficer();
  if (!Object.hasOwn(ACTIONS, name)) return "未知的操作";
  if (typeof input !== "object" || input === null || Array.isArray(input)) return "資料格式錯誤";
  const today = todayInTaipei();
  try {
    const err = await prisma.$transaction(async (tx) => {
      // 存放位置、財物跨學期共用，所以全服務同一把鎖；寫入量很小，不會塞車。
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('tpass-ledger'))`;
      await upsertPerson(tx, session, role);
      const term = typeof termId === "string" ? await tx.term.findUnique({ where: { id: termId } }) : null;
      if (!term) return "找不到這個學期，請重新整理。";
      if (!termWritable(term, today)) return "這個學期已經結束，只能檢視。";
      const before = await loadState(tx, term);
      const r = (ACTIONS[name] as unknown as AnyAction)(before, input, session.sub, today);
      if ("error" in r) return r.error;
      await saveDiff(tx, before, r.state);
      return null;
    }, TX);
    if (!err) revalidatePath("/", "layout");
    return err;
  } catch (e) {
    console.error(`[ledger] act ${name} failed`, e);
    return "儲存失敗，請稍後再試。若一直失敗請找資訊部。";
  }
}

export interface TermInput {
  id: string;
  name: string;
  start: string;
  end: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 開新學期（財務）。學期代號如 114-2；日期不可和既有學期重疊。 */
export async function createTerm(input: TermInput): Promise<string | null> {
  const { session, role } = await requireFinance();
  const id = String(input?.id ?? "").trim();
  const name = String(input?.name ?? "").trim();
  const { start, end } = input ?? {};
  if (!/^\d{3}-[12]$/.test(id)) return "學期代號格式是「學年-學期」，例如 114-2。";
  if (!name) return "請填學期名稱。";
  if (!DATE.test(start) || !DATE.test(end) || start >= end) return "起訖日期不正確。";
  try {
    const err = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('tpass-ledger'))`;
      await upsertPerson(tx, session, role);
      if (await tx.term.findUnique({ where: { id } })) return `學期 ${id} 已經存在。`;
      const overlap = await tx.term.findFirst({ where: { start: { lte: end }, end: { gte: start } } });
      if (overlap) return `日期和 ${overlap.name} 重疊。`;
      await tx.term.create({ data: { id, name, start, end } });
      return null;
    }, TX);
    if (!err) revalidatePath("/", "layout");
    return err;
  } catch (e) {
    console.error("[ledger] createTerm failed", e);
    return "儲存失敗，請稍後再試。";
  }
}

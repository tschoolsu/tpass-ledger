// 需要真的資料庫：DATABASE_URL 未設定時整組 skip。
// 全程在一個交易裡跑，最後丟標記錯誤讓它 rollback，不留測試資料。
import { describe, expect, it } from "vitest";
import { ACTIONS, type ActionName } from "@/lib/ledger/actions";
import type { LedgerState } from "@/lib/ledger/types";

const hasDb = !!process.env.DATABASE_URL;

class Rollback extends Error {}

/** 欄位排序後再序列化，讓比較不受 key 順序影響；集合依 id 排序。 */
function canon(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === "object") {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>)
        .filter(([, x]) => x !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, x]) => [k, canon(x)]),
    );
  }
  return v;
}

const COLLECTIONS = [
  "departments", "funds", "assets", "custody", "budget", "amendments",
  "entries", "transfers", "requests", "claims",
] as const;

function collections(s: LedgerState) {
  return Object.fromEntries(
    COLLECTIONS.map((k) => [
      k,
      canon((s[k] as { id: string }[]).toSorted((a, b) => a.id.localeCompare(b.id))),
    ]),
  );
}

describe.skipIf(!hasDb)("persist round-trip（真實資料庫）", () => {
  it("addDepartment → … → disburseClaim：每步重讀後與 action 回傳的 state 一致", async () => {
    const { prisma } = await import("@/lib/db");
    const { loadState, saveDiff } = await import("./repo");

    const tag = `t${Date.now().toString(36)}`;
    const fin = { id: `${tag}-fin`, name: "測試財務", email: `${tag}-fin@example.test`, role: "finance" };
    const off = { id: `${tag}-off`, name: "測試幹部", email: `${tag}-off@example.test`, role: "officer" };
    const term = { id: `${tag}`, name: "測試學期", start: "2999-01-01", end: "2999-12-31" };
    const today = "2999-03-01";

    const steps: string[] = [];
    try {
      await prisma.$transaction(
        async (tx) => {
          await tx.person.createMany({ data: [fin, off] });
          await tx.term.create({ data: term });

          let state = await loadState(tx, term);
          const step = async <N extends ActionName>(name: N, actorId: string, input: Parameters<(typeof ACTIONS)[N]>[1]) => {
            const r = (ACTIONS[name] as unknown as (s: LedgerState, i: unknown, a: string, t: string) => { state: LedgerState } | { error: string })(
              state, input, actorId, today,
            );
            if ("error" in r) throw new Error(`${name} 失敗：${r.error}`);
            await saveDiff(tx, state, r.state);
            const reloaded = await loadState(tx, term);
            expect(collections(reloaded), name).toEqual(collections(r.state));
            steps.push(name);
            state = reloaded;
            return reloaded;
          };

          state = await step("addDepartment", fin.id, { name: "秘書部", code: "11" });
          const dept = state.departments[0].id;
          state = await step("setDepartmentCode", fin.id, { deptId: dept, code: "21" });
          state = await step("addBudgetLine", fin.id, {
            dept, direction: "expense", xiang: "11", mu: "1112", planned: 5000, note: "備註",
          });
          state = await step("addBudgetLine", fin.id, {
            dept, direction: "income", xiang: "12", planned: 20000,
          });
          const expenseLine = state.budget.find((l) => l.direction === "expense")!;
          const incomeLine = state.budget.find((l) => l.direction === "income")!;
          state = await step("addFund", fin.id, { name: "現金袋", kind: "cash", custodianId: off.id });
          const fund = state.funds[0].id;
          state = await step("addEntry", fin.id, {
            date: today, lineId: incomeLine.id, dept, title: "上屆餘款", unitPrice: 10000, qty: 1,
            unit: "式", direction: "income", fundId: fund, handlerId: fin.id, proof: "none",
          });
          state = await step("submitClaim", off.id, {
            lineId: expenseLine.id, applicantId: off.id, spentAt: today,
            items: [{ title: "原子筆", unitPrice: 50, qty: 4, unit: "支", proof: "receipt", proofUrl: "https://example.test/r" }],
          });
          const claimId = state.claims[0].id;
          state = await step("reviewClaim", fin.id, { claimId, decision: "approve", approvedAmount: 150, note: "部分核銷" });
          state = await step("disburseClaim", fin.id, { claimId, payFundId: fund });

          expect(state.claims[0].status).toBe("disbursed");
          expect(state.entries.some((e) => e.claimId === claimId)).toBe(true);
          throw new Rollback();
        },
        { timeout: 30_000 },
      );
    } catch (e) {
      if (!(e instanceof Rollback)) throw e;
    }
    expect(steps).toHaveLength(9);
    // 確認真的 rollback
    expect(await prisma.term.findUnique({ where: { id: term.id } })).toBeNull();
    await prisma.$disconnect();
  });
});

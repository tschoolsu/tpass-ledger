// 資料庫 ↔ LedgerState。讀出一個學期的完整 state，action 跑完後只把有變的列寫回去。
import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { LedgerState, Term } from "@/lib/ledger/types";
import { clearedKeys, diffById } from "./diff";

type Db = Prisma.TransactionClient;
type Row = Record<string, unknown>;

/** Prisma delegate 只用到這四個方法；用最小介面避免每個 model 各寫一份。 */
interface Table {
  createMany(args: { data: Row[] }): Promise<unknown>;
  update(args: { where: { id: string }; data: Row }): Promise<unknown>;
  deleteMany(args: { where: { id: { in: string[] } } }): Promise<unknown>;
}

type Key = Exclude<keyof LedgerState, "term" | "people">;
type Item = { id: string } & object;

interface Spec {
  key: Key;
  table: (db: Db) => unknown;
  /** domain 物件 → 資料列（補上 domain 沒有、但資料表要的欄位） */
  toRow?: (item: Item, state: LedgerState) => Row;
  json?: readonly string[];
}

// 依外鍵相依排序：新增照這個順序、刪除反過來。
const SPECS: readonly Spec[] = [
  { key: "departments", table: (db) => db.department, toRow: (d, s) => ({ ...d, sort: s.departments.findIndex((x) => x.id === d.id) }) },
  { key: "funds", table: (db) => db.fund, json: ["restrictedTo"] },
  { key: "budget", table: (db) => db.budgetLine },
  { key: "amendments", table: (db) => db.budgetAmendment },
  { key: "entries", table: (db) => db.entry },
  { key: "assets", table: (db) => db.asset },
  {
    key: "custody",
    table: (db) => db.custodyTransfer,
    toRow: (c) => {
      const { target, ...rest } = c as unknown as Row & { target: { kind: string; id: string } };
      return { ...rest, targetKind: target.kind, targetId: target.id };
    },
  },
  { key: "transfers", table: (db) => db.transfer, toRow: (t, s) => ({ ...t, termId: s.term.id }) },
  { key: "requests", table: (db) => db.spendRequest, toRow: (r, s) => ({ ...r, termId: s.term.id }) },
  { key: "claims", table: (db) => db.claim, json: ["items", "rejectReasons"] },
];

/** 資料列的 null 一律轉成 undefined（domain 用選填欄位，不用 null）。 */
function clean<T>(row: object): T {
  return Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null)) as T;
}

export async function loadState(db: Db, term: Term): Promise<LedgerState> {
  const t = { termId: term.id };
  const [people, departments, funds, assets, custody, budget, amendments, entries, transfers, requests, claims] =
    await Promise.all([
      db.person.findMany({ select: { id: true, name: true, role: true }, orderBy: { name: "asc" } }),
      db.department.findMany({ orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, name: true, code: true } }),
      db.fund.findMany({ orderBy: { id: "asc" } }),
      db.asset.findMany({ orderBy: { id: "asc" } }),
      db.custodyTransfer.findMany({ orderBy: { date: "asc" } }),
      db.budgetLine.findMany({ where: t, orderBy: { id: "asc" } }),
      db.budgetAmendment.findMany({ where: { line: t }, orderBy: { approvedAt: "asc" } }),
      db.entry.findMany({ where: t, orderBy: [{ date: "asc" }, { id: "asc" }] }),
      db.transfer.findMany({ where: t, omit: { termId: true }, orderBy: { date: "asc" } }),
      db.spendRequest.findMany({ where: t, omit: { termId: true }, orderBy: { submittedAt: "asc" } }),
      db.claim.findMany({ where: t, orderBy: { submittedAt: "asc" } }),
    ]);
  return {
    term,
    people: people as LedgerState["people"],
    departments: departments.map((r) => clean(r)),
    funds: funds.map((r) => clean(r)),
    assets: assets.map((r) => clean(r)),
    custody: custody.map(({ targetKind, targetId, ...r }) =>
      clean({ ...r, target: { kind: targetKind, id: targetId } }),
    ),
    budget: budget.map((r) => clean(r)),
    amendments: amendments.map((r) => clean(r)),
    entries: entries.map((r) => clean(r)),
    transfers: transfers.map((r) => clean(r)),
    requests: requests.map((r) => clean(r)),
    claims: claims.map((r) => clean(r)),
  };
}

/** 把 action 前後的差異寫回資料庫。people 不經過這裡（只在登入時 upsert）。 */
export async function saveDiff(db: Db, before: LedgerState, after: LedgerState): Promise<void> {
  const diffs = SPECS.map((spec) => ({
    spec,
    table: spec.table(db) as Table,
    d: diffById(before[spec.key] as Item[], after[spec.key] as Item[]),
  }));
  const row = (spec: Spec, item: Item) => (spec.toRow ? spec.toRow(item, after) : { ...item });

  for (const { table, d } of [...diffs].reverse()) {
    if (d.deleted.length) await table.deleteMany({ where: { id: { in: d.deleted.map((x) => x.id) } } });
  }
  for (const { spec, table, d } of diffs) {
    if (d.created.length) await table.createMany({ data: d.created.map((x) => row(spec, x)) });
    for (const u of d.updated) {
      const data = row(spec, u.after);
      for (const k of clearedKeys(u.before, u.after)) {
        data[k] = spec.json?.includes(k) ? Prisma.DbNull : null;
      }
      delete data.id;
      await table.update({ where: { id: u.after.id }, data });
    }
  }
}

/** 目前學期：包含今天的學期；沒有就取最近開始的一個；完全沒有學期回傳 null。 */
export async function currentTerm(db: Db, today: string): Promise<Term | null> {
  const inRange = await db.term.findFirst({
    where: { start: { lte: today }, end: { gte: today } },
    orderBy: { start: "desc" },
  });
  return inRange ?? (await db.term.findFirst({ orderBy: { start: "desc" } }));
}

// 純函式：所有衍生數字都從 LedgerState 算出來，不另存。
import type {
  Asset,
  Claim,
  Direction,
  Entry,
  Fund,
  ISODate,
  LedgerState,
  Money,
  SpendRequest,
} from "./types";
import { lineLabel } from "./subjects";

export const CLAIM_REVIEW_DAYS = 5;
export const DEADLINE_WARN_DAYS = 60;
export const REQUEST_THRESHOLD = 1000;

export function entryAmount(e: Pick<Entry, "unitPrice" | "qty">): Money {
  return e.unitPrice * e.qty;
}

export function claimTotal(c: Pick<Claim, "items">): Money {
  return c.items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
}

/** b - a 的天數（可為負） */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
}

/** asOf：只算到該日（含）為止，用來和當天的盤點金額比對。 */
export function fundBalance(state: LedgerState, fundId: string, asOf?: ISODate): Money {
  const inRange = (d: ISODate) => asOf === undefined || d <= asOf;
  let bal = 0;
  for (const e of state.entries) {
    if (e.fundId !== fundId || !inRange(e.date)) continue;
    bal += e.direction === "income" ? entryAmount(e) : -entryAmount(e);
  }
  for (const t of state.transfers) {
    if (!inRange(t.date)) continue;
    if (t.toFundId === fundId) bal += t.amount;
    if (t.fromFundId === fundId) bal -= t.amount;
  }
  return bal;
}

export interface LineSummary {
  planned: Money;
  amended: Money;
  budget: Money;
  actual: Money;
  remaining: Money;
  /** actual / budget；budget 為 0 時，有實際數記 1、沒有記 0 */
  rate: number;
  /** 只有支出科目會超支 */
  over: boolean;
}

export function lineSummary(state: LedgerState, lineId: string): LineSummary {
  const line = state.budget.find((l) => l.id === lineId);
  if (!line) throw new Error(`找不到預算科目：${lineId}`);
  const amended = state.amendments
    .filter((a) => a.lineId === lineId)
    .reduce((s, a) => s + a.delta, 0);
  const budget = line.planned + amended;
  const actual = state.entries
    .filter((e) => e.lineId === lineId && e.direction === line.direction)
    .reduce((s, e) => s + entryAmount(e), 0);
  const rate = budget > 0 ? actual / budget : actual > 0 ? 1 : 0;
  return {
    planned: line.planned,
    amended,
    budget,
    actual,
    remaining: budget - actual,
    rate,
    over: line.direction === "expense" && actual > budget,
  };
}

export interface DeptSummary {
  deptId: string;
  name: string;
  budgetIncome: Money;
  budgetExpense: Money;
  actualIncome: Money;
  actualExpense: Money;
}

export function deptSummary(state: LedgerState): DeptSummary[] {
  return state.departments.map((d) => {
    const row: DeptSummary = {
      deptId: d.id,
      name: d.name,
      budgetIncome: 0,
      budgetExpense: 0,
      actualIncome: 0,
      actualExpense: 0,
    };
    for (const l of state.budget) {
      if (l.dept !== d.id) continue;
      const b = lineSummary(state, l.id).budget;
      if (l.direction === "income") row.budgetIncome += b;
      else row.budgetExpense += b;
    }
    for (const e of state.entries) {
      if (e.dept !== d.id) continue;
      if (e.direction === "income") row.actualIncome += entryAmount(e);
      else row.actualExpense += entryAmount(e);
    }
    return row;
  });
}

export function termTotals(state: LedgerState): {
  income: Money;
  expense: Money;
  balance: Money;
} {
  let income = 0;
  let expense = 0;
  for (const e of state.entries) {
    if (e.direction === "income") income += entryAmount(e);
    else expense += entryAmount(e);
  }
  return { income, expense, balance: income - expense };
}

export interface LedgerFilter {
  fundId?: string;
  lineId?: string;
  dept?: string;
  direction?: Direction;
}

export interface LedgerRow {
  entry: Entry;
  /** 有正負號：收入為正、支出為負 */
  signed: Money;
  /** 篩選後的清單累計到這一列的結餘 */
  balance: Money;
}

export function runningLedger(
  state: LedgerState,
  filter: LedgerFilter = {},
): LedgerRow[] {
  const rows = state.entries
    .filter(
      (e) =>
        (!filter.fundId || e.fundId === filter.fundId) &&
        (!filter.lineId || e.lineId === filter.lineId) &&
        (!filter.dept || e.dept === filter.dept) &&
        (!filter.direction || e.direction === filter.direction),
    )
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.date.localeCompare(b.e.date) || a.i - b.i);
  let balance = 0;
  return rows.map(({ e }) => {
    const signed = e.direction === "income" ? entryAmount(e) : -entryAmount(e);
    balance += signed;
    return { entry: e, signed, balance };
  });
}

export interface PendingAdvance {
  claimId: string;
  applicantId: string;
  amount: Money;
}

/** 已核可、還沒撥款：學生會欠部員的錢 */
export function pendingAdvances(state: LedgerState): PendingAdvance[] {
  return state.claims
    .filter((c) => c.status === "approved")
    .map((c) => ({
      claimId: c.id,
      applicantId: c.applicantId,
      amount: c.approvedAmount ?? claimTotal(c),
    }));
}

/** 迴避原則：只有 finance／officer 能審，而且不能是申請人本人 */
export function canReview(
  state: LedgerState,
  reviewerId: string,
  applicantId: string,
): boolean {
  const p = state.people.find((x) => x.id === reviewerId);
  if (!p) return false;
  if (p.role !== "finance" && p.role !== "officer") return false;
  return reviewerId !== applicantId;
}

/**
 * 誰能撥款：要有審核權且不是申請人（迴避），並且自己是財務，或申請人就是財務。
 * 一般單據由財務撥；財務自己代墊的單改由幹部撥，否則這張單沒有人能撥。
 */
export function canPayout(state: LedgerState, actorId: string, applicantId: string): boolean {
  if (!canReview(state, actorId, applicantId)) return false;
  const role = (id: string) => state.people.find((p) => p.id === id)?.role;
  return role(actorId) === "finance" || role(applicantId) === "finance";
}

/** 小於 1000 元可走臨時支用，不必先申請 */
export function needsRequest(amount: Money): boolean {
  return amount >= REQUEST_THRESHOLD;
}

export interface Alert {
  level: "danger" | "warn";
  kind:
    | "claim_overdue"
    | "over_budget"
    | "no_line"
    | "no_proof"
    | "grant_deadline"
    | "asset_lost";
  message: string;
  href?: string;
}

const yuan = (n: Money) => `${n.toLocaleString("en-US")} 元`;

export function alerts(state: LedgerState, today: ISODate): Alert[] {
  const out: Alert[] = [];

  for (const c of state.claims) {
    if (c.status !== "submitted") continue;
    const days = daysBetween(c.submittedAt, today);
    if (days > CLAIM_REVIEW_DAYS) {
      out.push({
        level: "warn",
        kind: "claim_overdue",
        message: `核銷單已送出 ${days} 天沒審核（SOP 規定 ${CLAIM_REVIEW_DAYS} 日內）`,
        href: `/claims#${c.id}`,
      });
    }
  }

  for (const l of state.budget) {
    const s = lineSummary(state, l.id);
    if (s.over) {
      out.push({
        level: "danger",
        kind: "over_budget",
        message: `「${lineLabel(l, state.departments)}」支出超過預算 ${yuan(s.actual - s.budget)}（預算 ${yuan(s.budget)}，已用 ${yuan(s.actual)}）`,
        href: `/ledger`,
      });
    }
  }

  for (const e of state.entries) {
    if (!e.lineId) {
      out.push({
        // 預算外支出是風險；預算外收入（例如意外拿到獎金）只需要提醒補科目
        level: e.direction === "expense" ? "danger" : "warn",
        kind: "no_line",
        message: `預算外帳目：「${e.title}」${yuan(entryAmount(e))} 沒有掛預算科目`,
        href: `/ledger`,
      });
    }
    if (e.direction === "expense" && e.proof === "none") {
      out.push({
        level: "warn",
        kind: "no_proof",
        message: `支出「${e.title}」${yuan(entryAmount(e))} 沒有憑證`,
        href: `/ledger`,
      });
    }
  }

  for (const f of state.funds) {
    if (f.deadline) {
      const left = daysBetween(today, f.deadline);
      const bal = fundBalance(state, f.id);
      if (left <= DEADLINE_WARN_DAYS && bal > 0) {
        out.push({
          level: left < 0 ? "danger" : "warn",
          kind: "grant_deadline",
          message:
            left < 0
              ? `專款「${f.name}」已逾期 ${-left} 天，還剩 ${yuan(bal)} 沒用完`
              : `專款「${f.name}」剩 ${left} 天到期，還剩 ${yuan(bal)} 沒用完`,
          href: `/custody`,
        });
      }
    }
  }

  for (const a of state.assets) {
    if (a.status !== "lost") continue;
    const who = state.people.find((p) => p.id === a.custodianId)?.name ?? "未知";
    out.push({
      level: "danger",
      kind: "asset_lost",
      message: `財物「${a.name}」已遺失（保管人：${who}）`,
      href: `/custody#${a.id}`,
    });
  }

  return out;
}

/** 王政凱 → 王○凱；王政 → 王○；四字以上中間全部遮蔽 */
export function maskName(name: string): string {
  const chars = Array.from(name.trim());
  if (chars.length <= 1) return chars.join("");
  if (chars.length === 2) return `${chars[0]}○`;
  return `${chars[0]}${"○".repeat(chars.length - 2)}${chars[chars.length - 1]}`;
}

export interface PublicView {
  term: LedgerState["term"];
  totals: ReturnType<typeof termTotals>;
  departments: DeptSummary[];
  categories: {
    category: string;
    direction: Direction;
    budget: Money;
    actual: Money;
  }[];
  details: {
    id: string;
    date: ISODate;
    dept: string;
    title: string;
    direction: Direction;
    amount: Money;
    handler: string;
  }[];
}

export function publicView(state: LedgerState): PublicView {
  const cats = new Map<string, PublicView["categories"][number]>();
  for (const l of state.budget) {
    const key = `${l.direction}:${l.category}`;
    const s = lineSummary(state, l.id);
    const row = cats.get(key) ?? {
      category: l.category,
      direction: l.direction,
      budget: 0,
      actual: 0,
    };
    row.budget += s.budget;
    row.actual += s.actual;
    cats.set(key, row);
  }
  const deptName = (id: string) =>
    state.departments.find((d) => d.id === id)?.name ?? id;
  const details = runningLedger(state)
    .filter((r) => r.entry.publicDetail)
    .map(({ entry: e }) => ({
      id: e.id,
      date: e.date,
      dept: deptName(e.dept),
      title: e.title,
      direction: e.direction,
      amount: entryAmount(e),
      handler: maskName(
        state.people.find((p) => p.id === e.handlerId)?.name ?? "",
      ),
    }));
  return {
    term: state.term,
    totals: termTotals(state),
    departments: deptSummary(state),
    categories: [...cats.values()],
    details,
  };
}

// ---------- 保管 ----------

export function custodyOf(
  state: LedgerState,
  personId: string,
): { funds: Fund[]; assets: Asset[] } {
  return {
    funds: state.funds.filter((f) => f.custodianId === personId),
    // 已報廢的東西不在任何人手上：不列入保管清單，換屆也不移交
    assets: state.assets.filter((a) => a.custodianId === personId && a.status !== "disposed"),
  };
}

// ---------- 單據串 ----------

export type Stage =
  | "request_review"
  | "request_rejected"
  | "awaiting_claim"
  | "claim_review"
  | "claim_rejected"
  | "awaiting_payout"
  | "done";

export interface Thread {
  id: string; // request.id 或 claim.id
  request?: SpendRequest;
  claim?: Claim;
  lineId: string;
  ownerId: string; // 申請人
  amount: Money;
  stage: Stage;
  since: ISODate; // 進入目前階段的日期
}

function claimStage(c: Claim): { stage: Stage; since: ISODate } {
  switch (c.status) {
    case "submitted":
      return { stage: "claim_review", since: c.submittedAt };
    case "rejected":
      return { stage: "claim_rejected", since: c.reviewedAt ?? c.submittedAt };
    case "approved":
      return { stage: "awaiting_payout", since: c.reviewedAt ?? c.submittedAt };
    case "disbursed":
      return {
        stage: "done",
        since: c.disbursedAt ?? c.reviewedAt ?? c.submittedAt,
      };
  }
}

/** 多張核銷單時：取不是 rejected 的最新一張；全被退回就取最新一張 */
function pickClaim(claims: Claim[]): Claim | undefined {
  const latest = (list: Claim[]) =>
    list.reduce<Claim | undefined>(
      (best, c) => (!best || c.submittedAt >= best.submittedAt ? c : best),
      undefined,
    );
  return latest(claims.filter((c) => c.status !== "rejected")) ?? latest(claims);
}

export function threads(state: LedgerState): Thread[] {
  const out: Thread[] = [];
  const linked = new Set<string>();
  for (const r of state.requests) {
    const claim = pickClaim(state.claims.filter((c) => c.requestId === r.id));
    for (const c of state.claims) if (c.requestId === r.id) linked.add(c.id);
    let stage: Stage;
    let since: ISODate;
    if (claim) {
      ({ stage, since } = claimStage(claim));
    } else if (r.status === "submitted") {
      stage = "request_review";
      since = r.submittedAt;
    } else if (r.status === "rejected") {
      stage = "request_rejected";
      since = r.reviewedAt ?? r.submittedAt;
    } else {
      stage = "awaiting_claim";
      since = r.reviewedAt ?? r.submittedAt;
    }
    out.push({
      id: r.id,
      request: r,
      claim,
      lineId: r.lineId,
      ownerId: r.applicantId,
      amount: claim ? (claim.approvedAmount ?? claimTotal(claim)) : r.amount,
      stage,
      since,
    });
  }
  for (const c of state.claims) {
    if (c.requestId && state.requests.some((r) => r.id === c.requestId)) continue;
    const { stage, since } = claimStage(c);
    out.push({
      id: c.id,
      claim: c,
      lineId: c.lineId,
      ownerId: c.applicantId,
      amount: c.approvedAmount ?? claimTotal(c),
      stage,
      since,
    });
  }
  return out
    .map((t, i) => ({ t, i }))
    .sort(
      (a, b) =>
        Number(a.t.stage === "done") - Number(b.t.stage === "done") ||
        a.t.since.localeCompare(b.t.since) ||
        a.i - b.i,
    )
    .map(({ t }) => t);
}

export function nextActor(
  _state: LedgerState,
  t: Thread,
): "owner" | "reviewer" | "finance" | null {
  switch (t.stage) {
    case "request_review":
    case "claim_review":
      return "reviewer";
    case "awaiting_claim":
    case "request_rejected":
    case "claim_rejected":
      return "owner";
    case "awaiting_payout":
      return "finance";
    case "done":
      return null;
  }
}

// ---------- 待辦 ----------

export interface Todo {
  key: string;
  urgency: "now" | "soon" | "info";
  title: string;
  detail: string;
  href: string;
  cta: string;
}

const URGENCY_ORDER = { now: 0, soon: 1, info: 2 } as const;

export function todoFor(
  state: LedgerState,
  personId: string,
  today: ISODate,
): Todo[] {
  const me = state.people.find((p) => p.id === personId);
  if (!me) return [];
  const nameOf = (id: string) =>
    state.people.find((p) => p.id === id)?.name ?? "未知";
  const itemOf = (lineId: string) =>
    {
    const l = state.budget.find((x) => x.id === lineId);
    return l ? lineLabel(l, state.departments) : "未分類";
  };
  const isReviewer = me.role === "finance" || me.role === "officer";
  const out: Todo[] = [];

  for (const t of threads(state)) {
    const who = nameOf(t.ownerId);
    const what = `${yuan(t.amount)}・${itemOf(t.lineId)}`;
    const isClaim = t.stage === "claim_review";
    if (
      isReviewer &&
      (t.stage === "request_review" || isClaim) &&
      canReview(state, personId, t.ownerId)
    ) {
      const days = daysBetween(t.since, today);
      out.push({
        key: `review:${t.id}`,
        urgency: days > CLAIM_REVIEW_DAYS ? "now" : "soon",
        title: `${who}的${isClaim ? "核銷單" : "支用申請"}等你審（${what}）`,
        detail:
          days > CLAIM_REVIEW_DAYS
            ? `已送出 ${days} 天，超過 SOP 規定的 ${CLAIM_REVIEW_DAYS} 日`
            : `已送出 ${days} 天`,
        href: `/claims#${t.id}`,
        cta: "去審核",
      });
    }
    if (t.stage === "awaiting_payout" && canPayout(state, personId, t.ownerId)) {
      out.push({
        key: `payout:${t.id}`,
        urgency: "soon",
        title: `${who}的核銷單等你撥款（${what}）`,
        detail: `已核可 ${yuan(t.amount)}，${daysBetween(t.since, today)} 天前核可，學生會還欠 ${who} 這筆錢`,
        href: `/claims#${t.id}`,
        cta: "去撥款",
      });
    }
    if (t.ownerId !== personId) continue;
    if (t.stage === "awaiting_claim") {
      out.push({
        key: `claim:${t.id}`,
        urgency: "soon",
        title: `你的支用申請已核可，請做核銷單（${what}）`,
        detail: `核可金額 ${yuan(t.amount)}，花完後備齊收據送核銷單`,
        href: `/claims#${t.id}`,
        cta: "做核銷單",
      });
    }
    if (t.stage === "request_rejected" || t.stage === "claim_rejected") {
      const note = (t.stage === "claim_rejected" ? t.claim?.reviewNote : t.request?.reviewNote) ?? "";
      out.push({
        key: `rejected:${t.id}`,
        urgency: "soon",
        title: `你的${t.stage === "claim_rejected" ? "核銷單" : "支用申請"}被駁回（${what}）`,
        detail: note ? `審核意見：${note}` : "請查看駁回原因後修正重送",
        href: `/claims#${t.id}`,
        cta: "看駁回原因",
      });
    }
  }

  if (me.role === "finance") {
    // 逾期未審的核銷單已經以「等你審」出現在上面，不再重複列一次
    alerts(state, today).filter((a) => a.kind !== "claim_overdue").forEach((a, i) => {
      out.push({
        key: `alert:${a.kind}:${i}`,
        urgency: a.level === "danger" ? "now" : "info",
        title: a.message,
        detail: a.level === "danger" ? "需要盡快處理" : "留意即可",
        href: a.href ?? "/",
        cta: "去處理",
      });
    });
  }

  for (const a of custodyOf(state, personId).assets) {
    if (a.status !== "lent" && a.status !== "lost") continue;
    out.push({
      key: `asset:${a.id}`,
      urgency: "soon",
      title:
        a.status === "lost"
          ? `你保管的「${a.name}」被標為遺失`
          : `你保管的「${a.name}」借出中`,
      detail: `${a.qty} ${a.unit}・放置處：${a.location}${a.note ? `・${a.note}` : ""}`,
      href: `/custody#${a.id}`,
      cta: a.status === "lost" ? "去處理" : "確認歸還",
    });
  }

  return out
    .map((t, i) => ({ t, i }))
    .sort((a, b) => URGENCY_ORDER[a.t.urgency] - URGENCY_ORDER[b.t.urgency] || a.i - b.i)
    .map(({ t }) => t);
}

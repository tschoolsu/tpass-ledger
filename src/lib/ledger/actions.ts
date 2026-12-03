// 狀態變更：純函式、immutable。回傳 { state } 或 { error }。
import { canPayout, canReview, claimTotal, custodyOf, fundBalance, needsRequest } from "./compute";
import { resolveSubject } from "./subjects";
import type {
  Asset,
  AssetStatus,
  Claim,
  ClaimItem,
  CustodyTransfer,
  Direction,
  Entry,
  FundKind,
  ISODate,
  LedgerState,
  Money,
  Person,
  RejectReason,
} from "./types";

export type ActionResult = { state: LedgerState } | { error: string };

const fail = (error: string): { error: string } => ({ error });
const uuid = () => crypto.randomUUID();

type Actor = { actor: Person } | { error: string };

function getActor(state: LedgerState, actorId: string): Actor {
  const actor = state.people.find((p) => p.id === actorId);
  if (!actor) return fail("找不到操作人");
  if (actor.role === "public") return fail("公開身分不能做任何操作");
  return { actor };
}

/** 只有財務能做的操作 */
function financeOnly(state: LedgerState, actorId: string): Actor {
  const a = getActor(state, actorId);
  if ("error" in a) return a;
  if (a.actor.role !== "finance") return fail("只有財務能執行這個操作");
  return a;
}

/** 財務或幹部；迴避原則另外用 canReview 檢查 */
function reviewerOnly(state: LedgerState, actorId: string): Actor {
  const a = getActor(state, actorId);
  if ("error" in a) return a;
  if (a.actor.role !== "finance" && a.actor.role !== "officer") {
    return fail("只有財務或幹部能審核");
  }
  return a;
}

/** 幹部只能用自己的 id 送單；財務可代送 */
function submitter(
  state: LedgerState,
  actorId: string,
  applicantId: string,
): Actor {
  const a = getActor(state, actorId);
  if ("error" in a) return a;
  if (a.actor.role === "officer" && applicantId !== actorId) {
    return fail("幹部只能用自己的身分送單");
  }
  if (!state.people.some((p) => p.id === applicantId)) {
    return fail("找不到申請人");
  }
  return a;
}

const validMoney = (n: Money) => Number.isInteger(n) && n >= 0;

/** 專款限制＋餘額檢查；通過回傳 null */
function checkSpend(
  state: LedgerState,
  fundId: string,
  lineId: string | undefined,
  amount: Money,
): string | null {
  const fund = state.funds.find((f) => f.id === fundId);
  if (!fund) return "找不到存放位置";
  if (fund.restrictedTo && (!lineId || !fund.restrictedTo.includes(lineId))) {
    return `「${fund.name}」是專款，只能用在指定的預算科目`;
  }
  if (fundBalance(state, fundId) < amount) {
    return `「${fund.name}」餘額不足`;
  }
  return null;
}

// ---------- 財務操作 ----------

export type AddEntryInput = Omit<Entry, "id" | "termId">;

export function addEntry(
  state: LedgerState,
  input: AddEntryInput,
  actorId: string,
  _today: ISODate,
): ActionResult {
  const a = financeOnly(state, actorId);
  if ("error" in a) return a;
  if (!validMoney(input.unitPrice)) return fail("單價必須是非負整數");
  if (!Number.isInteger(input.qty) || input.qty <= 0) {
    return fail("數量必須是正整數");
  }
  if (!state.funds.some((f) => f.id === input.fundId)) {
    return fail("找不到存放位置");
  }
  // 不變式：有掛科目的帳目，部門一律等於科目的部門（只有預算外帳目才用自己的 dept）
  let dept = input.dept;
  if (input.lineId) {
    const line = state.budget.find((l) => l.id === input.lineId);
    if (!line) return fail("找不到預算科目");
    if (line.direction !== input.direction) return fail("預算科目的收支方向不符");
    dept = line.dept;
  }
  if (input.direction === "expense") {
    const err = checkSpend(
      state,
      input.fundId,
      input.lineId,
      input.unitPrice * input.qty,
    );
    if (err) return fail(err);
  }
  const entry: Entry = { ...input, dept, id: uuid(), termId: state.term.id };
  return { state: { ...state, entries: [...state.entries, entry] } };
}

export function amendBudget(
  state: LedgerState,
  input: { lineId: string; delta: Money; reason: string; ref?: string },
  actorId: string,
  today: ISODate,
): ActionResult {
  const a = financeOnly(state, actorId);
  if ("error" in a) return a;
  const line = state.budget.find((l) => l.id === input.lineId);
  if (!line) return fail("找不到預算科目");
  if (!Number.isInteger(input.delta) || input.delta === 0) {
    return fail("修正金額必須是非零整數");
  }
  if (!input.reason.trim()) return fail("預算修正必須寫理由");
  const sum = state.amendments
    .filter((x) => x.lineId === line.id)
    .reduce((s, x) => s + x.delta, 0);
  if (line.planned + sum + input.delta < 0) return fail("修正後預算不能小於 0");
  return {
    state: {
      ...state,
      amendments: [
        ...state.amendments,
        {
          id: uuid(),
          lineId: line.id,
          delta: input.delta,
          reason: input.reason.trim(),
          approvedAt: today,
          ref: input.ref,
        },
      ],
    },
  };
}

export function addTransfer(
  state: LedgerState,
  input: { fromFundId: string; toFundId: string; amount: Money; note?: string },
  actorId: string,
  today: ISODate,
): ActionResult {
  const a = financeOnly(state, actorId);
  if ("error" in a) return a;
  if (input.fromFundId === input.toFundId) return fail("來源與目的不能是同一個存放位置");
  const from = state.funds.find((f) => f.id === input.fromFundId);
  const to = state.funds.find((f) => f.id === input.toFundId);
  if (!from || !to) return fail("找不到存放位置");
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    return fail("調撥金額必須是正整數");
  }
  if (from.restrictedTo || to.restrictedTo) return fail("專款不能調撥");
  if (fundBalance(state, from.id) < input.amount) {
    return fail(`「${from.name}」餘額不足`);
  }
  return {
    state: {
      ...state,
      transfers: [
        ...state.transfers,
        {
          id: uuid(),
          date: today,
          fromFundId: from.id,
          toFundId: to.id,
          amount: input.amount,
          operatorId: actorId,
          note: input.note,
        },
      ],
    },
  };
}

// ---------- 財物與保管 ----------

const ASSET_STATUSES: AssetStatus[] = ["in_stock", "lent", "lost", "disposed"];
const posInt = (n: number) => Number.isInteger(n) && n > 0;

export function addAsset(
  state: LedgerState,
  input: Omit<Asset, "id">,
  actorId: string,
  _today: ISODate,
): ActionResult {
  const a = reviewerOnly(state, actorId);
  if ("error" in a) return fail("只有財務或幹部能登錄財物");
  if (!input.name.trim()) return fail("財物名稱不能空白");
  if (!posInt(input.qty)) return fail("數量必須是正整數");
  if (!state.people.some((p) => p.id === input.custodianId)) return fail("找不到保管人");
  if (!ASSET_STATUSES.includes(input.status)) return fail("財物狀態不正確");
  if (input.entryId) {
    const e = state.entries.find((x) => x.id === input.entryId);
    if (!e) return fail("找不到對應的帳目");
    if (e.direction !== "expense") return fail("對應的帳目必須是支出");
  }
  const asset: Asset = { ...input, name: input.name.trim(), id: uuid() };
  return { state: { ...state, assets: [...state.assets, asset] } };
}

export function updateAsset(
  state: LedgerState,
  input: {
    id: string;
    status?: AssetStatus;
    location?: string;
    qty?: number;
    note?: string;
  },
  actorId: string,
  _today: ISODate,
): ActionResult {
  const a = getActor(state, actorId);
  if ("error" in a) return a;
  const asset = state.assets.find((x) => x.id === input.id);
  if (!asset) return fail("找不到財物");
  const privileged = a.actor.role === "finance" || a.actor.role === "officer";
  if (!privileged && asset.custodianId !== actorId) {
    return fail("只有財務、幹部或保管人能更新財物");
  }
  if (input.status !== undefined && !ASSET_STATUSES.includes(input.status)) {
    return fail("財物狀態不正確");
  }
  if (input.qty !== undefined && !posInt(input.qty)) return fail("數量必須是正整數");
  if (input.location !== undefined && !input.location.trim()) {
    return fail("放置位置不能空白");
  }
  const patch: Partial<Asset> = {};
  if (input.status !== undefined) patch.status = input.status;
  if (input.location !== undefined) patch.location = input.location.trim();
  if (input.qty !== undefined) patch.qty = input.qty;
  if (input.note !== undefined) patch.note = input.note.trim() || undefined;
  return {
    state: {
      ...state,
      assets: state.assets.map((x) => (x.id === asset.id ? { ...x, ...patch } : x)),
    },
  };
}

export function transferCustody(
  state: LedgerState,
  input: { target: { kind: "fund" | "asset"; id: string }; toId: string; note?: string },
  actorId: string,
  today: ISODate,
): ActionResult {
  const a = getActor(state, actorId);
  if ("error" in a) return a;
  const item =
    input.target.kind === "fund"
      ? state.funds.find((f) => f.id === input.target.id)
      : state.assets.find((x) => x.id === input.target.id);
  if (!item) return fail("找不到要移交的項目");
  if (a.actor.role !== "finance" && item.custodianId !== actorId) {
    return fail("只有財務或目前的保管人能移交");
  }
  if (!state.people.some((p) => p.id === input.toId)) return fail("找不到接手人");
  if (input.toId === item.custodianId) return fail("不能轉給自己：接手人已經是保管人");
  const record: CustodyTransfer = {
    id: uuid(),
    target: input.target,
    fromId: item.custodianId,
    toId: input.toId,
    date: today,
    note: input.note?.trim() || undefined,
  };
  const reassign = <T extends { id: string; custodianId: string }>(list: T[]) =>
    list.map((x) => (x.id === item.id ? { ...x, custodianId: input.toId } : x));
  return {
    state: {
      ...state,
      funds: input.target.kind === "fund" ? reassign(state.funds) : state.funds,
      assets: input.target.kind === "asset" ? reassign(state.assets) : state.assets,
      custody: [...state.custody, record],
    },
  };
}

/** 換屆移交：fromId 保管的所有錢與財物一次交給 toId，共用一個 batchId */
export function handoverAll(
  state: LedgerState,
  input: { fromId: string; toId: string; note?: string },
  actorId: string,
  today: ISODate,
): ActionResult {
  const a = financeOnly(state, actorId);
  if ("error" in a) return a;
  if (!state.people.some((p) => p.id === input.fromId)) return fail("找不到移交人");
  if (!state.people.some((p) => p.id === input.toId)) return fail("找不到接手人");
  if (input.fromId === input.toId) return fail("移交人與接手人不能是同一人");
  const { funds, assets } = custodyOf(state, input.fromId);
  if (funds.length + assets.length === 0) return fail("移交人沒有保管任何東西");
  const moving = new Set([...funds, ...assets].map((x) => x.id));
  const batchId = uuid();
  const note = input.note?.trim() || undefined;
  const targets = [
    ...funds.map((f) => ({ kind: "fund" as const, id: f.id })),
    ...assets.map((x) => ({ kind: "asset" as const, id: x.id })),
  ];
  const records: CustodyTransfer[] = targets.map((target) => ({
    id: uuid(),
    target,
    fromId: input.fromId,
    toId: input.toId,
    date: today,
    batchId,
    note,
  }));
  const move = <T extends { id: string; custodianId: string }>(x: T): T =>
    moving.has(x.id) ? { ...x, custodianId: input.toId } : x;
  return {
    state: {
      ...state,
      funds: state.funds.map(move),
      assets: state.assets.map(move),
      custody: [...state.custody, ...records],
    },
  };
}

// ---------- 支用申請 ----------

export function submitRequest(
  state: LedgerState,
  input: { lineId: string; applicantId: string; amount: Money; purpose: string },
  actorId: string,
  today: ISODate,
): ActionResult {
  const a = submitter(state, actorId, input.applicantId);
  if ("error" in a) return a;
  if (!state.budget.some((l) => l.id === input.lineId)) return fail("找不到預算科目");
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    return fail("申請金額必須是正整數");
  }
  if (!input.purpose.trim()) return fail("必須填寫用途");
  return {
    state: {
      ...state,
      requests: [
        ...state.requests,
        {
          id: uuid(),
          lineId: input.lineId,
          applicantId: input.applicantId,
          amount: input.amount,
          purpose: input.purpose.trim(),
          submittedAt: today,
          status: "submitted",
        },
      ],
    },
  };
}

export function reviewRequest(
  state: LedgerState,
  input: { requestId: string; decision: "approve" | "reject"; note?: string },
  actorId: string,
  today: ISODate,
): ActionResult {
  const a = reviewerOnly(state, actorId);
  if ("error" in a) return a;
  const req = state.requests.find((r) => r.id === input.requestId);
  if (!req) return fail("找不到申請單");
  if (req.status !== "submitted") return fail("這張申請單已審核過");
  if (!canReview(state, actorId, req.applicantId)) {
    return fail("迴避原則：不能審核自己的申請");
  }
  if (input.decision === "reject" && !input.note?.trim()) {
    return fail("退回必須附理由");
  }
  return {
    state: {
      ...state,
      requests: state.requests.map((r) =>
        r.id === req.id
          ? {
              ...r,
              status: input.decision === "approve" ? "approved" : "rejected",
              reviewerId: actorId,
              reviewedAt: today,
              reviewNote: input.note?.trim() || undefined,
            }
          : r,
      ),
    },
  };
}

// ---------- 核銷 ----------

export function submitClaim(
  state: LedgerState,
  input: {
    lineId: string;
    requestId?: string;
    applicantId: string;
    items: ClaimItem[];
    spentAt: ISODate;
  },
  actorId: string,
  today: ISODate,
): ActionResult {
  const a = submitter(state, actorId, input.applicantId);
  if ("error" in a) return a;
  if (!state.budget.some((l) => l.id === input.lineId)) return fail("找不到預算科目");
  if (input.items.length === 0) return fail("至少要有一個品項");
  for (const i of input.items) {
    if (!i.title.trim()) return fail("品項名稱不能空白");
    if (!validMoney(i.unitPrice)) return fail("單價必須是非負整數");
    if (!Number.isInteger(i.qty) || i.qty <= 0) return fail("數量必須是正整數");
  }
  const total = claimTotal({ items: input.items });
  if (total <= 0) return fail("核銷金額必須大於 0");
  if (input.requestId) {
    const req = state.requests.find((r) => r.id === input.requestId);
    if (!req) return fail("找不到申請單");
    if (req.status !== "approved") return fail("申請單尚未核可");
    if (req.applicantId !== input.applicantId) return fail("申請單不是同一人");
    if (req.lineId !== input.lineId) return fail("申請單與核銷單的預算科目不同");
  } else if (needsRequest(total)) {
    return fail("單筆 1000 元以上必須先有核可的支用申請");
  }
  const claim: Claim = {
    id: uuid(),
    termId: state.term.id,
    lineId: input.lineId,
    requestId: input.requestId,
    applicantId: input.applicantId,
    items: input.items,
    spentAt: input.spentAt,
    submittedAt: today,
    status: "submitted",
  };
  return { state: { ...state, claims: [...state.claims, claim] } };
}

export function reviewClaim(
  state: LedgerState,
  input: {
    claimId: string;
    decision: "approve" | "reject";
    approvedAmount?: Money;
    rejectReasons?: RejectReason[];
    note?: string;
  },
  actorId: string,
  today: ISODate,
): ActionResult {
  const a = reviewerOnly(state, actorId);
  if ("error" in a) return a;
  const claim = state.claims.find((c) => c.id === input.claimId);
  if (!claim) return fail("找不到核銷單");
  if (claim.status !== "submitted") return fail("這張核銷單已審核過");
  if (!canReview(state, actorId, claim.applicantId)) {
    return fail("迴避原則：不能審核自己的核銷單");
  }
  let patch: Partial<Claim>;
  if (input.decision === "reject") {
    if (!input.rejectReasons?.length) return fail("退回必須附理由");
    patch = {
      status: "rejected",
      rejectReasons: input.rejectReasons,
      reviewNote: input.note?.trim() || undefined,
    };
  } else {
    const total = claimTotal(claim);
    const amount = input.approvedAmount ?? total;
    if (!Number.isInteger(amount) || amount <= 0) return fail("核可金額必須是正整數");
    if (amount > total) return fail("核可金額不能超過明細合計");
    if (claim.requestId) {
      const req = state.requests.find((r) => r.id === claim.requestId);
      if (!req) return fail("找不到申請單");
      if (amount > req.amount) return fail("核可金額不能超過申請額");
    }
    patch = {
      status: "approved",
      approvedAmount: amount,
      reviewNote: input.note?.trim() || undefined,
    };
  }
  return {
    state: {
      ...state,
      claims: state.claims.map((c) =>
        c.id === claim.id
          ? { ...c, ...patch, reviewerId: actorId, reviewedAt: today }
          : c,
      ),
    },
  };
}

export function disburseClaim(
  state: LedgerState,
  input: { claimId: string; payFundId: string },
  actorId: string,
  today: ISODate,
): ActionResult {
  const claim = state.claims.find((c) => c.id === input.claimId);
  if (!claim) return fail("找不到核銷單");
  if (claim.status !== "approved" || claim.approvedAmount === undefined) {
    return fail("只有已核可的核銷單能撥款");
  }
  if (actorId === claim.applicantId) return fail("迴避原則：不能替自己的核銷單撥款");
  if (!canPayout(state, actorId, claim.applicantId)) {
    return fail("財務本人代墊的單由幹部撥款；其餘由財務撥款");
  }
  const amount = claim.approvedAmount;
  const err = checkSpend(state, input.payFundId, claim.lineId, amount);
  if (err) return fail(err);
  const line = state.budget.find((l) => l.id === claim.lineId);
  if (!line) return fail("找不到預算科目");
  const first = claim.items[0];
  const extra = claim.items.length > 1 ? `等 ${claim.items.length} 項` : "";
  const entry: Entry = {
    id: uuid(),
    termId: state.term.id,
    date: today,
    occurredAt: claim.spentAt,
    lineId: claim.lineId,
    dept: line.dept,
    title: `${first.title}${extra}`,
    unitPrice: amount,
    qty: 1,
    unit: "式",
    direction: "expense",
    fundId: input.payFundId,
    handlerId: claim.applicantId,
    proof: first.proof,
    proofUrl: first.proofUrl,
    claimId: claim.id,
  };
  return {
    state: {
      ...state,
      entries: [...state.entries, entry],
      claims: state.claims.map((c) =>
        c.id === claim.id
          ? { ...c, status: "disbursed", payFundId: input.payFundId, disbursedAt: today }
          : c,
      ),
    },
  };
}

// ---------- 期初設定（財務） ----------

const FUND_KINDS: FundKind[] = ["school_account", "cash", "grant"];

export function addDepartment(
  state: LedgerState,
  input: { name: string; code: string },
  actorId: string,
  _today: ISODate,
): ActionResult {
  const a = financeOnly(state, actorId);
  if ("error" in a) return a;
  const name = input.name.trim();
  const code = (input.code ?? "").trim();
  if (!name) return fail("部門名稱不能空白");
  if (state.departments.some((d) => d.name === name)) return fail("已有同名的部門");
  const codeErr = checkDeptCode(state, code);
  if (codeErr) return fail(codeErr);
  return {
    state: { ...state, departments: [...state.departments, { id: uuid(), name, code }] },
  };
}

/** 部門編號：兩位數字、全會唯一（自己除外）。回傳錯誤訊息或 null。 */
function checkDeptCode(state: LedgerState, code: string, selfId?: string): string | null {
  if (!/^\d{2}$/.test(code)) return "部門編號要是兩位數字，例：11、22";
  if (state.departments.some((d) => d.code === code && d.id !== selfId)) return "已有相同編號的部門";
  return null;
}

/** 補填或修改部門編號（舊部門沒有編號，科目就組不出完整編號）。 */
export function setDepartmentCode(
  state: LedgerState,
  input: { deptId: string; code: string },
  actorId: string,
  _today: ISODate,
): ActionResult {
  const a = financeOnly(state, actorId);
  if ("error" in a) return a;
  if (!state.departments.some((d) => d.id === input.deptId)) return fail("找不到部門");
  const code = (input.code ?? "").trim();
  const codeErr = checkDeptCode(state, code, input.deptId);
  if (codeErr) return fail(codeErr);
  return {
    state: {
      ...state,
      departments: state.departments.map((d) => (d.id === input.deptId ? { ...d, code } : d)),
    },
  };
}

export function addBudgetLine(
  state: LedgerState,
  input: {
    dept: string;
    direction: Direction;
    xiang: string; // 項編號（必填），見 subjects.ts
    mu?: string; // 目編號（選填）
    planned: Money;
    note?: string;
  },
  actorId: string,
  _today: ISODate,
): ActionResult {
  const a = financeOnly(state, actorId);
  if ("error" in a) return a;
  if (!state.departments.some((d) => d.id === input.dept)) return fail("找不到部門");
  if (input.direction !== "income" && input.direction !== "expense") {
    return fail("收支方向不正確");
  }
  const subject = resolveSubject(input.direction, input.xiang, input.mu || undefined);
  if (!subject) return fail("找不到這個項／目，請從會計科目編號表選");
  if (!validMoney(input.planned)) return fail("預算必須是非負整數");
  const subjectCode = subject.leaf?.code ?? subject.group.code;
  const dup = state.budget.some(
    (l) =>
      l.termId === state.term.id &&
      l.dept === input.dept &&
      l.direction === input.direction &&
      l.subjectCode === subjectCode,
  );
  if (dup) return fail("這個學期同部門已有相同科目的預算");
  return {
    state: {
      ...state,
      budget: [
        ...state.budget,
        {
          id: uuid(),
          termId: state.term.id,
          dept: input.dept,
          category: subject.group.name,
          item: subject.leaf?.name,
          subjectCode,
          direction: input.direction,
          planned: input.planned,
          note: input.note?.trim() || undefined,
        },
      ],
    },
  };
}

export function addFund(
  state: LedgerState,
  input: {
    name: string;
    kind: FundKind;
    custodianId: string;
    restrictedTo?: string[];
    deadline?: ISODate;
  },
  actorId: string,
  _today: ISODate,
): ActionResult {
  const a = financeOnly(state, actorId);
  if ("error" in a) return a;
  const name = input.name.trim();
  if (!name) return fail("存放位置名稱不能空白");
  if (!FUND_KINDS.includes(input.kind)) return fail("存放位置種類不正確");
  if (!state.people.some((p) => p.id === input.custodianId)) return fail("找不到保管人");
  const restricted = input.restrictedTo?.length ? input.restrictedTo : undefined;
  if (restricted && !restricted.every((id) => state.budget.some((l) => l.id === id))) {
    return fail("專款限定的預算科目不存在");
  }
  return {
    state: {
      ...state,
      funds: [
        ...state.funds,
        {
          id: uuid(),
          name,
          kind: input.kind,
          custodianId: input.custodianId,
          restrictedTo: restricted,
          deadline: input.deadline || undefined,
        },
      ],
    },
  };
}

export const ACTIONS = {
  addEntry,
  amendBudget,
  addTransfer,
  addAsset,
  updateAsset,
  transferCustody,
  handoverAll,
  submitRequest,
  reviewRequest,
  submitClaim,
  reviewClaim,
  disburseClaim,
  addDepartment,
  setDepartmentCode,
  addBudgetLine,
  addFund,
} as const;

export type ActionName = keyof typeof ACTIONS;
export type ActionInput<N extends ActionName> = Parameters<(typeof ACTIONS)[N]>[1];

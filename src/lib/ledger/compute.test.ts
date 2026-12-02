import { describe, expect, it } from "vitest";
import {
  alerts,
  canReview,
  claimTotal,
  custodyOf,
  daysBetween,
  deptSummary,
  entryAmount,
  fundBalance,
  lineSummary,
  maskName,
  needsRequest,
  nextActor,
  pendingAdvances,
  publicView,
  runningLedger,
  termTotals,
  threads,
  todoFor,
} from "./compute";
import { SEED_TODAY, seed } from "./seed";
import type { Claim, LedgerState, SpendRequest } from "./types";

describe("entryAmount / claimTotal / daysBetween", () => {
  it("單價 × 數量", () => {
    expect(entryAmount({ unitPrice: 200, qty: 81 })).toBe(16200);
  });
  it("核銷單合計", () => {
    expect(claimTotal(seed.claims.find((c) => c.id === "c6")!)).toBe(3200);
  });
  it("天數差", () => {
    expect(daysBetween("2025-12-10", "2025-12-20")).toBe(10);
  });
});

describe("fundBalance", () => {
  it("學校專戶：收入 − 支出 − 調撥出", () => {
    expect(fundBalance(seed, "f-school")).toBe(30977);
  });
  it("現金袋含調撥進來", () => {
    expect(fundBalance(seed, "f-cash")).toBe(1845);
  });
  it("專款", () => {
    expect(fundBalance(seed, "f-grant")).toBe(37500);
  });
  it("三個位置加總 = 學期結餘", () => {
    const sum = seed.funds.reduce((s, f) => s + fundBalance(seed, f.id), 0);
    expect(sum).toBe(termTotals(seed).balance);
  });
});

describe("lineSummary", () => {
  it("雜支：期初 1500 + 修正 3500", () => {
    const s = lineSummary(seed, "b-misc");
    expect(s).toMatchObject({
      planned: 1500,
      amended: 3500,
      budget: 5000,
      actual: 3800,
      remaining: 1200,
      over: false,
    });
    expect(s.rate).toBeCloseTo(0.76);
  });
  it("追加預算 10885", () => {
    expect(lineSummary(seed, "b-rights")).toMatchObject({
      budget: 10885,
      actual: 3000,
    });
  });
  it("超支會標 over", () => {
    const s = {
      ...seed,
      entries: [
        ...seed.entries,
        { ...seed.entries[5], id: "x", unitPrice: 5000 },
      ],
    };
    expect(lineSummary(s, "b-misc").over).toBe(true);
  });
  it("找不到科目丟錯", () => {
    expect(() => lineSummary(seed, "nope")).toThrow();
  });
});

describe("termTotals / deptSummary", () => {
  it("seed 與手算一致", () => {
    // 收入 18777 + 16200 + 10000 + 3000 + 50000；支出 1800+2000+4000+800+555+8000+4500+2400+600+3000
    expect(termTotals(seed)).toEqual({
      income: 97977,
      expense: 27655,
      balance: 70322,
    });
  });
  it("部門彙總", () => {
    const act = deptSummary(seed).find((d) => d.deptId === "d-act")!;
    expect(act.budgetExpense).toBe(8000);
    expect(act.actualExpense).toBe(4000 + 600 + 2400); // 補助支出掛會本部科目，不算活動部
    const sec = deptSummary(seed).find((d) => d.deptId === "d-sec")!;
    expect(sec.budgetExpense).toBe(5000);
  });
});

describe("runningLedger", () => {
  it("依日期排序並滾動結餘", () => {
    const rows = runningLedger(seed);
    expect(rows.map((r) => r.entry.date)).toEqual(
      [...rows.map((r) => r.entry.date)].sort(),
    );
    expect(rows[0].balance).toBe(18777);
    expect(rows[1].balance).toBe(18777 + 16200);
    expect(rows.at(-1)!.balance).toBe(70322);
  });
  it("篩選存放位置後結餘從 0 起算", () => {
    const rows = runningLedger(seed, { fundId: "f-grant" });
    expect(rows.map((r) => r.balance)).toEqual([50000, 42000, 37500]);
  });
});

describe("pendingAdvances", () => {
  it("只列已核可未撥款，金額用核可額", () => {
    expect(pendingAdvances(seed)).toEqual([
      { claimId: "c3", applicantId: "p-m5", amount: 500 },
    ]);
  });
});

describe("canReview / needsRequest", () => {
  it("財務、幹部可審；自己不能審自己", () => {
    expect(canReview(seed, "p-fin", "p-m1")).toBe(true);
    expect(canReview(seed, "p-pres", "p-m1")).toBe(true);
    expect(canReview(seed, "p-fin", "p-fin")).toBe(false);
    expect(canReview(seed, "p-pres", "p-pres")).toBe(false);
  });
  it("幹部可審別人；公開身分與不存在的人不能審", () => {
    expect(canReview(seed, "p-m1", "p-m2")).toBe(true);
    const s = { ...seed, people: [...seed.people, { id: "pub", name: "訪客", role: "public" as const }] };
    expect(canReview(s, "pub", "p-m2")).toBe(false);
    expect(canReview(seed, "ghost", "p-m2")).toBe(false);
  });
  it("1000 元門檻", () => {
    expect(needsRequest(999)).toBe(false);
    expect(needsRequest(1000)).toBe(true);
  });
});

describe("alerts", () => {
  const list = alerts(seed, SEED_TODAY);
  it("逾期核銷單", () => {
    const a = list.filter((x) => x.kind === "claim_overdue");
    expect(a).toHaveLength(1);
    expect(a[0].href).toContain("c1");
  });
  it("預算外帳目（貨運費）", () => {
    expect(
      list.some((x) => x.kind === "no_line" && x.message.includes("貨運費")),
    ).toBe(true);
  });
  it("沒憑證的支出", () => {
    expect(
      list.some((x) => x.kind === "no_proof" && x.message.includes("選票")),
    ).toBe(true);
  });
  it("seed 沒有超支，專款未近期限", () => {
    expect(list.some((x) => x.kind === "over_budget")).toBe(false);
    expect(list.some((x) => x.kind === "grant_deadline")).toBe(false);
  });
  it("專款 60 天內到期且未用完", () => {
    const a = alerts(seed, "2026-11-10");
    expect(a.some((x) => x.kind === "grant_deadline")).toBe(true);
  });
  it("遺失財物是 danger，連到保管頁", () => {
    const a = list.filter((x) => x.kind === "asset_lost");
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ level: "danger", href: "/custody#as-laser" });
  });
  it("超支警示", () => {
    const s = {
      ...seed,
      entries: [...seed.entries, { ...seed.entries[5], id: "x", unitPrice: 5000 }],
    };
    expect(alerts(s, SEED_TODAY).some((x) => x.kind === "over_budget")).toBe(true);
  });
});

describe("maskName", () => {
  it("三個字", () => expect(maskName("王政凱")).toBe("王○凱"));
  it("兩個字", () => expect(maskName("王政")).toBe("王○"));
  it("四個字", () => expect(maskName("歐陽慕白")).toBe("歐○○白"));
  it("一個字與空字串", () => {
    expect(maskName("王")).toBe("王");
    expect(maskName("")).toBe("");
  });
});

describe("publicView", () => {
  const v = publicView(seed);
  it("彙總與全域一致", () => {
    expect(v.totals).toEqual(termTotals(seed));
    expect(v.departments).toHaveLength(seed.departments.length);
  });
  it("類別彙總", () => {
    const misc = v.categories.find((c) => c.category === "雜支")!;
    expect(misc).toMatchObject({ budget: 5000, actual: 3800 });
  });
  it("只列公開明細，人名遮蔽", () => {
    expect(v.details.map((d) => d.id).sort()).toEqual(["e04", "e05", "e08", "e12"]);
    const d = v.details.find((x) => x.id === "e08")!;
    expect(d.handler).toBe("許○蘭");
    expect(JSON.stringify(v)).not.toContain("許若蘭");
  });
});

describe("seed 結構", () => {
  it("人員與狀態涵蓋", () => {
    expect(seed.people.filter((p) => p.role === "finance")).toHaveLength(1);
    expect(seed.people.filter((p) => p.role === "officer")).toHaveLength(8);
    expect(new Set(seed.claims.map((c) => c.status))).toEqual(
      new Set(["submitted", "approved", "rejected", "disbursed"]),
    );
    expect(fundBalance(seed, "f-school")).toBeGreaterThan(0);
  });
});

describe("fundBalance asOf", () => {
  it("只算到指定日期（含）為止", async () => {
    const { fundBalance } = await import("./compute");
    const { seed } = await import("./seed");
    const fid = seed.funds[0].id;
    const dates = [...seed.entries.filter((e) => e.fundId === fid).map((e) => e.date)].sort();
    const mid = dates[Math.floor(dates.length / 2)];
    expect(fundBalance(seed, fid, "1900-01-01")).toBe(0);
    expect(fundBalance(seed, fid, "2999-12-31")).toBe(fundBalance(seed, fid));
    const manual = seed.entries
      .filter((e) => e.fundId === fid && e.date <= mid)
      .reduce((s, e) => s + (e.direction === "income" ? 1 : -1) * e.unitPrice * e.qty, 0) +
      seed.transfers
        .filter((t) => t.date <= mid)
        .reduce((s, t) => s + (t.toFundId === fid ? t.amount : 0) - (t.fromFundId === fid ? t.amount : 0), 0);
    expect(fundBalance(seed, fid, mid)).toBe(manual);
  });
});

describe("部門不變式", () => {
  it("seed 裡有掛科目的帳目，部門都等於科目的部門", async () => {
    const { seed } = await import("./seed");
    for (const e of seed.entries) {
      if (!e.lineId) continue;
      const line = seed.budget.find((l) => l.id === e.lineId)!;
      expect(e.dept, e.id).toBe(line.dept);
    }
  });
  it("預算外支出是 danger、預算外收入是 warn", async () => {
    const { seed } = await import("./seed");
    const noLine = alerts(seed, "2025-12-20").filter((a) => a.kind === "no_line");
    expect(noLine.find((a) => a.message.includes("貨運費"))?.level).toBe("danger");
    expect(noLine.find((a) => a.message.includes("Gemini"))?.level).toBe("warn");
  });
});

describe("custodyOf", () => {
  it("列出某人保管的錢與財物", () => {
    const c = custodyOf(seed, "p-fin");
    expect(c.funds.map((f) => f.id).sort()).toEqual(["f-cash", "f-school"]);
    expect(c.assets.map((a) => a.id)).toContain("as-seal");
    expect(custodyOf(seed, "p-m6")).toEqual({ funds: [], assets: [] });
  });
});

const req = (o: Partial<SpendRequest>): SpendRequest => ({
  id: "rq", lineId: "b-misc", applicantId: "p-m1", amount: 2000, purpose: "x",
  submittedAt: "2025-12-01", status: "submitted", ...o,
});
const clm = (o: Partial<Claim>): Claim => ({
  id: "cl", termId: "114-1", lineId: "b-misc", applicantId: "p-m1",
  items: [{ title: "x", unitPrice: 1500, qty: 1, unit: "式", proof: "receipt" }],
  spentAt: "2025-12-02", submittedAt: "2025-12-03", status: "submitted", ...o,
});
const world = (requests: SpendRequest[], claims: Claim[]): LedgerState => ({
  ...seed, requests, claims,
});
const stageOf = (s: LedgerState, id: string) => threads(s).find((t) => t.id === id)!;

describe("threads 不受角色過濾", () => {
  it("幹部看得到別人的 thread", () => {
    const owners = new Set(threads(seed).map((t) => t.ownerId));
    expect(owners.has("p-m2")).toBe(true);
    expect(todoFor(seed, "p-m1", SEED_TODAY).some((t) => t.key === "review:c1")).toBe(true);
  });
});

describe("threads", () => {
  it("七種 stage 全部推得出來", () => {
    const cases: [string, SpendRequest[], Claim[], string][] = [
      ["rq", [req({})], [], "request_review"],
      ["rq", [req({ status: "rejected", reviewedAt: "2025-12-02" })], [], "request_rejected"],
      ["rq", [req({ status: "approved", reviewedAt: "2025-12-02" })], [], "awaiting_claim"],
      ["rq", [req({ status: "approved" })], [clm({ requestId: "rq" })], "claim_review"],
      ["rq", [req({ status: "approved" })], [clm({ requestId: "rq", status: "rejected" })], "claim_rejected"],
      ["rq", [req({ status: "approved" })], [clm({ requestId: "rq", status: "approved", approvedAmount: 1200 })], "awaiting_payout"],
      ["rq", [req({ status: "approved" })], [clm({ requestId: "rq", status: "disbursed", approvedAmount: 1200, disbursedAt: "2025-12-10" })], "done"],
    ];
    for (const [id, rs, cs, stage] of cases) {
      expect(stageOf(world(rs, cs), id).stage).toBe(stage);
    }
  });
  it("臨時支用（無申請單）自己成一串，id 是核銷單 id", () => {
    const t = stageOf(world([], [clm({ id: "solo" })]), "solo");
    expect(t).toMatchObject({ stage: "claim_review", ownerId: "p-m1", amount: 1500, since: "2025-12-03" });
    expect(t.request).toBeUndefined();
  });
  it("多張核銷單取不是 rejected 的最新一張；全退回取最新", () => {
    const rs = [req({ status: "approved" })];
    const a = clm({ id: "a", requestId: "rq", status: "rejected", submittedAt: "2025-12-03" });
    const b = clm({ id: "b", requestId: "rq", status: "submitted", submittedAt: "2025-12-05" });
    const c = clm({ id: "c", requestId: "rq", status: "rejected", submittedAt: "2025-12-08" });
    expect(stageOf(world(rs, [a, b, c]), "rq").claim!.id).toBe("b");
    expect(stageOf(world(rs, [a, c]), "rq").claim!.id).toBe("c");
    expect(threads(world(rs, [a, b, c]))).toHaveLength(1);
  });
  it("金額：核可額優先，其次核銷合計，最後申請額", () => {
    const rs = [req({ status: "approved" })];
    expect(stageOf(world(rs, []), "rq").amount).toBe(2000);
    expect(stageOf(world(rs, [clm({ requestId: "rq" })]), "rq").amount).toBe(1500);
    expect(stageOf(world(rs, [clm({ requestId: "rq", status: "approved", approvedAmount: 1200 })]), "rq").amount).toBe(1200);
  });
  it("未完成在前，同類 since 舊的在前", () => {
    const s = world(
      [req({ id: "new", submittedAt: "2025-12-10" }), req({ id: "old", submittedAt: "2025-12-01" }), req({ id: "fin", status: "approved" })],
      [clm({ id: "cf", requestId: "fin", status: "disbursed", disbursedAt: "2025-11-01" })],
    );
    expect(threads(s).map((t) => t.id)).toEqual(["old", "new", "fin"]);
  });
  it("seed 的 c5、c6 串到 r2、r1 並完成", () => {
    expect(stageOf(seed, "r2")).toMatchObject({ stage: "done", amount: 2400 });
    expect(stageOf(seed, "r1").claim!.id).toBe("c6");
    expect(stageOf(seed, "r3").stage).toBe("request_review");
  });
});

describe("nextActor", () => {
  it("各 stage 輪到誰", () => {
    const t = (stage: string) => nextActor(seed, { stage } as never);
    expect(t("request_review")).toBe("reviewer");
    expect(t("claim_review")).toBe("reviewer");
    expect(t("awaiting_claim")).toBe("owner");
    expect(t("request_rejected")).toBe("owner");
    expect(t("claim_rejected")).toBe("owner");
    expect(t("awaiting_payout")).toBe("finance");
    expect(t("done")).toBeNull();
  });
});

describe("todoFor", () => {
  it("財務看得到待撥款與逾期待審", () => {
    const todos = todoFor(seed, "p-fin", SEED_TODAY);
    const pay = todos.find((t) => t.key === "payout:c3");
    expect(pay).toMatchObject({ cta: "去撥款", href: "/claims#c3" });
    expect(pay!.title).toContain("紀沐恩");
    const c1 = todos.find((t) => t.key === "review:c1")!;
    expect(c1).toMatchObject({ urgency: "now", cta: "去審核", href: "/claims#c1" });
    expect(c1.title).toBe("白子謙的核銷單等你審（600 元・工作坊／講座）");
    expect(todos.find((t) => t.key === "review:c2")!.urgency).toBe("soon");
  });
  it("排序 now → soon → info", () => {
    const order = { now: 0, soon: 1, info: 2 };
    const u = todoFor(seed, "p-fin", SEED_TODAY).map((t) => order[t.urgency]);
    expect(u).toEqual([...u].sort((a, b) => a - b));
    expect(u).toContain(2);
  });
  it("財務的 alerts 轉成待辦：danger → now、warn → info", () => {
    const todos = todoFor(seed, "p-fin", SEED_TODAY).filter((t) => t.key.startsWith("alert:"));
    expect(todos.find((t) => t.title.includes("貨運費"))).toMatchObject({ urgency: "now", cta: "去處理", href: "/ledger" });
    expect(todos.find((t) => t.title.includes("選票"))!.urgency).toBe("info");
  });
  it("幹部是申請人時，看不到自己的那張", () => {
    const s = world([req({ applicantId: "p-pres" }), req({ id: "rq2", applicantId: "p-m1" })], []);
    const keys = todoFor(s, "p-pres", "2025-12-02").map((t) => t.key);
    expect(keys).not.toContain("review:rq");
    expect(keys).toContain("review:rq2");
    expect(todoFor(s, "p-fin", "2025-12-02").map((t) => t.key)).toContain("review:rq");
  });
  it("幹部看得到自己 awaiting_claim 與被駁回的單，看不到別人的 awaiting_claim", () => {
    const s = world(
      [req({ status: "approved", reviewedAt: "2025-12-02" }), req({ id: "rq2", applicantId: "p-m2", status: "approved" })],
      [],
    );
    const todos = todoFor(s, "p-m1", SEED_TODAY);
    expect(todos).toHaveLength(1);
    expect(todos[0]).toMatchObject({ cta: "做核銷單", href: "/claims#rq" });
    expect(todos[0].detail).toContain("2,000");
    const rej = todoFor(seed, "p-m6", SEED_TODAY).find((t) => t.key === "rejected:c4");
    expect(rej).toMatchObject({ cta: "看駁回原因" });
    expect(todoFor(seed, "p-m3", SEED_TODAY).some((t) => t.key.startsWith("review:"))).toBe(true);
  });
  it("自己保管的 lent／lost 財物產生 soon，在庫的不產生", () => {
    const m2 = todoFor(seed, "p-m2", SEED_TODAY);
    expect(m2.find((t) => t.key === "asset:as-tent")).toMatchObject({ urgency: "soon", href: "/custody#as-tent" });
    expect(m2.some((t) => t.key === "asset:as-xmas")).toBe(false);
    expect(todoFor(seed, "p-m4", SEED_TODAY).some((t) => t.key === "asset:as-laser")).toBe(true);
  });
  it("不存在的人回空陣列", () => {
    expect(todoFor(seed, "ghost", SEED_TODAY)).toEqual([]);
  });
});

describe("todoFor 不重複列逾期核銷單", () => {
  it("逾期的單只以『等你審』出現一次", async () => {
    const { todoFor } = await import("./compute");
    const { seed } = await import("./seed");
    const t = todoFor(seed, "p-fin", "2025-12-20");
    expect(t.filter((x) => x.title.includes("10 天") || x.detail.includes("10 天")).length).toBe(1);
  });
});

describe("待辦與警示的連結只指向存在的頁面", () => {
  it("alerts 與 todoFor 的 href 都在五頁之內", async () => {
    const { alerts, todoFor } = await import("./compute");
    const { seed } = await import("./seed");
    const ok = /^\/(ledger|claims|custody|public)?(#[\w-]+)?$/;
    const over = {
      ...seed,
      entries: [...seed.entries, { ...seed.entries.find((e) => e.lineId === "b-xmas")!, id: "e-over", amount: 99999 }],
    };
    const hrefs = [
      ...alerts(over, "2026-12-01").map((a) => a.href),
      ...seed.people.flatMap((p) => todoFor(over, p.id, "2026-12-01").map((t) => t.href)),
    ].filter(Boolean);
    expect(hrefs.filter((h) => !ok.test(h!))).toEqual([]);
  });
});

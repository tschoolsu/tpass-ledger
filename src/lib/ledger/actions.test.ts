import { describe, expect, it } from "vitest";
import { lineLabel } from "./subjects";
import {
  addBudgetLine,
  addDepartment,
  setDepartmentCode,
  addEntry,
  addFund,
  addTransfer,
  amendBudget,
  disburseClaim,
  addAsset,
  handoverAll,
  transferCustody,
  updateAsset,
  reviewClaim,
  reviewRequest,
  submitClaim,
  submitRequest,
  type ActionResult,
} from "./actions";
import { fundBalance, lineSummary } from "./compute";
import { SEED_TODAY as TODAY, seed } from "./seed";
import type { LedgerState } from "./types";

function ok(r: ActionResult): LedgerState {
  if ("error" in r) throw new Error(`預期成功卻失敗：${r.error}`);
  return r.state;
}
function err(r: ActionResult): string {
  if (!("error" in r)) throw new Error("預期失敗卻成功");
  return r.error;
}

const entryInput = {
  date: TODAY,
  lineId: "b-misc",
  dept: "d-sec",
  title: "膠帶",
  unitPrice: 100,
  qty: 2,
  unit: "個",
  direction: "expense" as const,
  fundId: "f-cash",
  handlerId: "p-fin",
  proof: "receipt" as const,
};

describe("addEntry", () => {
  it("財務可新增，且不改動原 state", () => {
    const s = ok(addEntry(seed, entryInput, "p-fin", TODAY));
    expect(s.entries).toHaveLength(seed.entries.length + 1);
    expect(seed.entries).toHaveLength(15);
    expect(fundBalance(s, "f-cash")).toBe(1845 - 200);
  });
  it("部員、公開、會長都不行", () => {
    expect(err(addEntry(seed, entryInput, "p-m1", TODAY))).toMatch(/財務/);
    expect(err(addEntry(seed, entryInput, "p-pres", TODAY))).toMatch(/財務/);
    expect(err(addEntry(seed, entryInput, "ghost", TODAY))).toMatch(/找不到/);
  });
  it("餘額不足被擋", () => {
    expect(err(addEntry(seed, { ...entryInput, unitPrice: 99999 }, "p-fin", TODAY))).toMatch(/餘額不足/);
  });
  it("專款不能用在非限定科目", () => {
    const r = addEntry(seed, { ...entryInput, fundId: "f-grant" }, "p-fin", TODAY);
    expect(err(r)).toMatch(/專款/);
  });
  it("專款用在限定科目可以", () => {
    ok(addEntry(seed, { ...entryInput, fundId: "f-grant", lineId: "b-grant-out" }, "p-fin", TODAY));
  });
});

describe("amendBudget", () => {
  it("追加並疊加到預算", () => {
    const s = ok(amendBudget(seed, { lineId: "b-xmas", delta: 500, reason: "加場" }, "p-fin", TODAY));
    expect(lineSummary(s, "b-xmas").budget).toBe(3500);
    expect(s.amendments.at(-1)!.approvedAt).toBe(TODAY);
  });
  it("必須寫理由、不能刪到負數、部員不行", () => {
    expect(err(amendBudget(seed, { lineId: "b-xmas", delta: 500, reason: " " }, "p-fin", TODAY))).toMatch(/理由/);
    expect(err(amendBudget(seed, { lineId: "b-xmas", delta: -9999, reason: "x" }, "p-fin", TODAY))).toMatch(/小於 0/);
    expect(err(amendBudget(seed, { lineId: "b-xmas", delta: 1, reason: "x" }, "p-m1", TODAY))).toBeTruthy();
  });
});

describe("addTransfer", () => {
  it("調撥改變兩邊餘額、總額不變", () => {
    const s = ok(addTransfer(seed, { fromFundId: "f-school", toFundId: "f-cash", amount: 1000 }, "p-fin", TODAY));
    expect(fundBalance(s, "f-school")).toBe(29977);
    expect(fundBalance(s, "f-cash")).toBe(2845);
  });
  it("餘額不足、同一位置、專款、非財務都被擋", () => {
    expect(err(addTransfer(seed, { fromFundId: "f-cash", toFundId: "f-school", amount: 99999 }, "p-fin", TODAY))).toMatch(/餘額不足/);
    expect(err(addTransfer(seed, { fromFundId: "f-cash", toFundId: "f-cash", amount: 1 }, "p-fin", TODAY))).toBeTruthy();
    expect(err(addTransfer(seed, { fromFundId: "f-grant", toFundId: "f-cash", amount: 1 }, "p-fin", TODAY))).toMatch(/專款/);
    expect(err(addTransfer(seed, { fromFundId: "f-school", toFundId: "f-cash", amount: 1 }, "p-m1", TODAY))).toBeTruthy();
  });
});

describe("addAsset / updateAsset", () => {
  const input = { name: "訂書機", category: "器材", qty: 2, unit: "台", location: "辦公室", custodianId: "p-m1", status: "in_stock" as const };
  it("財務與幹部可新增，公開身分不行", () => {
    expect(ok(addAsset(seed, input, "p-fin", TODAY)).assets).toHaveLength(seed.assets.length + 1);
    ok(addAsset(seed, input, "p-pres", TODAY));
    ok(addAsset(seed, input, "p-m1", TODAY));
    const withPub = { ...seed, people: [...seed.people, { id: "pub", name: "訪客", role: "public" as const }] };
    expect(err(addAsset(withPub, input, "pub", TODAY))).toBeTruthy();
  });
  it("數量、保管人、帳目驗證", () => {
    expect(err(addAsset(seed, { ...input, qty: 0 }, "p-fin", TODAY))).toMatch(/正整數/);
    expect(err(addAsset(seed, { ...input, qty: 1.5 }, "p-fin", TODAY))).toMatch(/正整數/);
    expect(err(addAsset(seed, { ...input, custodianId: "ghost" }, "p-fin", TODAY))).toMatch(/保管人/);
    expect(err(addAsset(seed, { ...input, entryId: "nope" }, "p-fin", TODAY))).toMatch(/帳目/);
    expect(err(addAsset(seed, { ...input, entryId: "e01" }, "p-fin", TODAY))).toMatch(/支出/);
    ok(addAsset(seed, { ...input, entryId: "e14" }, "p-fin", TODAY));
  });
  it("保管人、財務、幹部可更新；公開身分不行", () => {
    const s = ok(updateAsset(seed, { id: "as-mic", status: "lent", note: "借出" }, "p-m1", TODAY));
    expect(s.assets.find((a) => a.id === "as-mic")).toMatchObject({ status: "lent", note: "借出" });
    ok(updateAsset(seed, { id: "as-mic", qty: 3 }, "p-fin", TODAY));
    ok(updateAsset(seed, { id: "as-mic", qty: 3 }, "p-m3", TODAY));
    const withPub = { ...seed, people: [...seed.people, { id: "pub", name: "訪客", role: "public" as const }] };
    expect(err(updateAsset(withPub, { id: "as-mic", qty: 3 }, "pub", TODAY))).toBeTruthy();
    expect(err(updateAsset(seed, { id: "as-mic", qty: 0 }, "p-m1", TODAY))).toBeTruthy();
    expect(err(updateAsset(seed, { id: "ghost" }, "p-fin", TODAY))).toMatch(/找不到/);
  });
});

describe("transferCustody", () => {
  it("保管人移交財物，改保管人並留紀錄", () => {
    const s = ok(transferCustody(seed, { target: { kind: "asset", id: "as-mic" }, toId: "p-m3" }, "p-m1", TODAY));
    expect(s.assets.find((a) => a.id === "as-mic")!.custodianId).toBe("p-m3");
    expect(s.custody.at(-1)).toMatchObject({ target: { kind: "asset", id: "as-mic" }, fromId: "p-m1", toId: "p-m3", date: TODAY });
  });
  it("財務可移交別人保管的錢", () => {
    const s = ok(transferCustody(seed, { target: { kind: "fund", id: "f-grant" }, toId: "p-fin" }, "p-fin", TODAY));
    expect(s.funds.find((f) => f.id === "f-grant")!.custodianId).toBe("p-fin");
  });
  it("非保管人也非財務不能移交；幹部也不行", () => {
    expect(err(transferCustody(seed, { target: { kind: "asset", id: "as-mic" }, toId: "p-m3" }, "p-m3", TODAY))).toBeTruthy();
    expect(err(transferCustody(seed, { target: { kind: "fund", id: "f-cash" }, toId: "p-m3" }, "p-m3", TODAY))).toBeTruthy();
    expect(err(transferCustody(seed, { target: { kind: "asset", id: "as-mic" }, toId: "p-m3" }, "p-pres", TODAY))).toBeTruthy();
  });
  it("轉給自己、找不到對象都被擋", () => {
    expect(err(transferCustody(seed, { target: { kind: "asset", id: "as-mic" }, toId: "p-m1" }, "p-m1", TODAY))).toBeTruthy();
    expect(err(transferCustody(seed, { target: { kind: "asset", id: "as-mic" }, toId: "ghost" }, "p-m1", TODAY))).toMatch(/接手人/);
    expect(err(transferCustody(seed, { target: { kind: "asset", id: "ghost" }, toId: "p-m3" }, "p-fin", TODAY))).toMatch(/找不到/);
  });
});

describe("handoverAll", () => {
  it("一次移交所有錢與財物，batchId 相同", () => {
    const s = ok(handoverAll(seed, { fromId: "p-fin", toId: "p-m6", note: "換屆" }, "p-fin", TODAY));
    expect(s.funds.some((f) => f.custodianId === "p-fin")).toBe(false);
    expect(s.assets.some((a) => a.custodianId === "p-fin")).toBe(false);
    const finFunds = seed.funds.filter((f) => f.custodianId === "p-fin").length;
    const finAssets = seed.assets.filter((a) => a.custodianId === "p-fin").length;
    const added = s.custody.slice(seed.custody.length);
    expect(added).toHaveLength(finFunds + finAssets);
    expect(new Set(added.map((c) => c.batchId)).size).toBe(1);
    expect(added[0].batchId).toBeTruthy();
    expect(added.every((c) => c.fromId === "p-fin" && c.toId === "p-m6" && c.date === TODAY)).toBe(true);
    // 其他人的不動
    expect(s.assets.find((a) => a.id === "as-mic")!.custodianId).toBe("p-m1");
  });
  it("只有財務；沒東西可移交要報錯；同一人被擋", () => {
    expect(err(handoverAll(seed, { fromId: "p-m1", toId: "p-m6" }, "p-pres", TODAY))).toMatch(/財務/);
    expect(err(handoverAll(seed, { fromId: "p-m6", toId: "p-m1" }, "p-fin", TODAY))).toMatch(/沒有保管/);
    expect(err(handoverAll(seed, { fromId: "p-m1", toId: "p-m1" }, "p-fin", TODAY))).toBeTruthy();
  });
});

describe("submitRequest / reviewRequest", () => {
  const input = { lineId: "b-xmas", applicantId: "p-m1", amount: 800, purpose: "貼紙" };
  it("幹部用自己的 id 可以送", () => {
    const s = ok(submitRequest(seed, input, "p-m1", TODAY));
    expect(s.requests.at(-1)).toMatchObject({ status: "submitted", submittedAt: TODAY });
  });
  it("幹部不能冒用別人", () => {
    expect(err(submitRequest(seed, input, "p-m2", TODAY))).toMatch(/自己/);
  });
  it("公開身分不能送", () => {
    const s = { ...seed, people: [...seed.people, { id: "pub", name: "訪客", role: "public" as const }] };
    expect(err(submitRequest(s, { ...input, applicantId: "pub" }, "pub", TODAY))).toBeTruthy();
  });
  it("幹部可核可", () => {
    const s = ok(reviewRequest(seed, { requestId: "r3", decision: "approve" }, "p-pres", TODAY));
    expect(s.requests.find((r) => r.id === "r3")).toMatchObject({ status: "approved", reviewerId: "p-pres" });
  });
  it("退回必須附理由", () => {
    expect(err(reviewRequest(seed, { requestId: "r3", decision: "reject" }, "p-fin", TODAY))).toMatch(/理由/);
    const s = ok(reviewRequest(seed, { requestId: "r3", decision: "reject", note: "預算不足" }, "p-fin", TODAY));
    expect(s.requests.find((r) => r.id === "r3")!.status).toBe("rejected");
  });
  it("迴避原則：自己的申請不能自己審", () => {
    const s = ok(submitRequest(seed, { ...input, applicantId: "p-pres" }, "p-pres", TODAY));
    const id = s.requests.at(-1)!.id;
    expect(err(reviewRequest(s, { requestId: id, decision: "approve" }, "p-pres", TODAY))).toMatch(/迴避/);
    ok(reviewRequest(s, { requestId: id, decision: "approve" }, "p-fin", TODAY));
  });
  it("公開身分不能審核；已審過不能再審", () => {
    const withPub = { ...seed, people: [...seed.people, { id: "pub", name: "訪客", role: "public" as const }] };
    expect(err(reviewRequest(withPub, { requestId: "r3", decision: "approve" }, "pub", TODAY))).toBeTruthy();
    expect(err(reviewRequest(seed, { requestId: "r1", decision: "approve" }, "p-fin", TODAY))).toMatch(/已審核/);
  });
});

describe("submitClaim", () => {
  const items = [{ title: "貼紙", unitPrice: 100, qty: 3, unit: "包", proof: "receipt" as const }];
  const base = { lineId: "b-xmas", applicantId: "p-m1", items, spentAt: "2025-12-19" };
  it("小額免申請", () => {
    const s = ok(submitClaim(seed, base, "p-m1", TODAY));
    expect(s.claims.at(-1)).toMatchObject({ status: "submitted", submittedAt: TODAY });
  });
  it("幹部不能代別人送", () => {
    expect(err(submitClaim(seed, base, "p-m2", TODAY))).toMatch(/自己/);
  });
  it("1000 元以上要有核可的申請單", () => {
    const big = [{ ...items[0], unitPrice: 1000 }];
    expect(err(submitClaim(seed, { ...base, items: big }, "p-m1", TODAY))).toMatch(/申請/);
    ok(submitClaim(seed, { ...base, items: big, requestId: "r2" }, "p-m1", TODAY));
    expect(err(submitClaim(seed, { ...base, items: big, requestId: "r3" }, "p-m1", TODAY))).toBeTruthy();
  });
  it("空明細被擋", () => {
    expect(err(submitClaim(seed, { ...base, items: [] }, "p-m1", TODAY))).toBeTruthy();
  });
});

describe("reviewClaim", () => {
  it("核可預設等於明細合計", () => {
    const s = ok(reviewClaim(seed, { claimId: "c1", decision: "approve" }, "p-fin", TODAY));
    expect(s.claims.find((c) => c.id === "c1")).toMatchObject({ status: "approved", approvedAmount: 600, reviewerId: "p-fin" });
  });
  it("部分核銷", () => {
    const s = ok(reviewClaim(seed, { claimId: "c1", decision: "approve", approvedAmount: 400 }, "p-pres", TODAY));
    expect(s.claims.find((c) => c.id === "c1")!.approvedAmount).toBe(400);
  });
  it("不能超過明細合計", () => {
    expect(err(reviewClaim(seed, { claimId: "c1", decision: "approve", approvedAmount: 601 }, "p-fin", TODAY))).toMatch(/明細/);
  });
  it("有 requestId 時不能超過申請額", () => {
    const s = ok(submitClaim(seed, {
      lineId: "b-xmas", requestId: "r2", applicantId: "p-m1", spentAt: TODAY,
      items: [{ title: "大單", unitPrice: 3000, qty: 1, unit: "式", proof: "receipt" }],
    }, "p-m1", TODAY));
    const id = s.claims.at(-1)!.id;
    expect(err(reviewClaim(s, { claimId: id, decision: "approve" }, "p-fin", TODAY))).toMatch(/申請額/);
    ok(reviewClaim(s, { claimId: id, decision: "approve", approvedAmount: 2500 }, "p-fin", TODAY));
  });
  it("退回必須附理由", () => {
    expect(err(reviewClaim(seed, { claimId: "c1", decision: "reject" }, "p-fin", TODAY))).toMatch(/理由/);
    const s = ok(reviewClaim(seed, { claimId: "c1", decision: "reject", rejectReasons: ["bad_proof"] }, "p-fin", TODAY));
    expect(s.claims.find((c) => c.id === "c1")).toMatchObject({ status: "rejected", rejectReasons: ["bad_proof"] });
  });
  it("公開身分不能審核；一般幹部可審別人的單", () => {
    const withPub = { ...seed, people: [...seed.people, { id: "pub", name: "訪客", role: "public" as const }] };
    expect(err(reviewClaim(withPub, { claimId: "c1", decision: "approve" }, "pub", TODAY))).toBeTruthy();
    ok(reviewClaim(seed, { claimId: "c1", decision: "approve" }, "p-m1", TODAY));
    expect(err(reviewClaim(seed, { claimId: "c1", decision: "approve" }, "p-m2", TODAY))).toMatch(/迴避/);
  });
  it("迴避原則：財務不能審自己的核銷單", () => {
    const s = ok(submitClaim(seed, {
      lineId: "b-misc", applicantId: "p-fin", spentAt: TODAY,
      items: [{ title: "膠水", unitPrice: 50, qty: 1, unit: "個", proof: "receipt" }],
    }, "p-fin", TODAY));
    const id = s.claims.at(-1)!.id;
    expect(err(reviewClaim(s, { claimId: id, decision: "approve" }, "p-fin", TODAY))).toMatch(/迴避/);
    ok(reviewClaim(s, { claimId: id, decision: "approve" }, "p-pres", TODAY));
  });
  it("已審過的不能再審", () => {
    expect(err(reviewClaim(seed, { claimId: "c3", decision: "approve" }, "p-fin", TODAY))).toMatch(/已審核/);
  });
});

describe("disburseClaim", () => {
  it("撥款產生 Entry，從指定存放位置扣款", () => {
    const s = ok(disburseClaim(seed, { claimId: "c3", payFundId: "f-cash" }, "p-fin", TODAY));
    const e = s.entries.at(-1)!;
    expect(e).toMatchObject({
      claimId: "c3", direction: "expense", unitPrice: 500, qty: 1, fundId: "f-cash",
      lineId: "b-election", handlerId: "p-m5", title: "競選海報輸出", date: TODAY,
    });
    expect(fundBalance(s, "f-cash")).toBe(1845 - 500);
    expect(fundBalance(s, "f-school")).toBe(30977);
    expect(s.claims.find((c) => c.id === "c3")).toMatchObject({ status: "disbursed", payFundId: "f-cash", disbursedAt: TODAY });
  });
  it("多品項標題加「等 N 項」", () => {
    const s0 = ok(submitClaim(seed, {
      lineId: "b-misc", applicantId: "p-m4", spentAt: TODAY,
      items: [
        { title: "膠帶", unitPrice: 50, qty: 1, unit: "個", proof: "receipt" },
        { title: "釘書針", unitPrice: 30, qty: 1, unit: "盒", proof: "receipt" },
        { title: "迴紋針", unitPrice: 20, qty: 1, unit: "盒", proof: "receipt" },
      ],
    }, "p-m4", TODAY));
    const id = s0.claims.at(-1)!.id;
    const s1 = ok(reviewClaim(s0, { claimId: id, decision: "approve" }, "p-fin", TODAY));
    const s2 = ok(disburseClaim(s1, { claimId: id, payFundId: "f-cash" }, "p-fin", TODAY));
    expect(s2.entries.at(-1)).toMatchObject({ title: "膠帶等 3 項", unitPrice: 100 });
  });
  it("餘額不足拒絕撥款", () => {
    const drained = {
      ...seed,
      transfers: [...seed.transfers, { id: "tx", date: TODAY, fromFundId: "f-cash", toFundId: "f-school", amount: 1800, operatorId: "p-fin" }],
    };
    expect(fundBalance(drained, "f-cash")).toBe(45);
    expect(err(disburseClaim(drained, { claimId: "c3", payFundId: "f-cash" }, "p-fin", TODAY))).toMatch(/餘額不足/);
  });
  it("專款不能用在非限定科目", () => {
    expect(err(disburseClaim(seed, { claimId: "c3", payFundId: "f-grant" }, "p-fin", TODAY))).toMatch(/專款/);
  });
  it("只有已核可的能撥；幹部不能撥一般單", () => {
    expect(err(disburseClaim(seed, { claimId: "c1", payFundId: "f-cash" }, "p-fin", TODAY))).toMatch(/已核可/);
    expect(err(disburseClaim(seed, { claimId: "c3", payFundId: "f-cash" }, "p-pres", TODAY))).toMatch(/財務/);
    expect(err(disburseClaim(seed, { claimId: "c3", payFundId: "f-cash" }, "p-m5", TODAY))).toBeTruthy();
  });
  it("不能撥兩次", () => {
    const s = ok(disburseClaim(seed, { claimId: "c3", payFundId: "f-cash" }, "p-fin", TODAY));
    expect(err(disburseClaim(s, { claimId: "c3", payFundId: "f-cash" }, "p-fin", TODAY))).toBeTruthy();
  });
});

describe("addEntry 部門跟著科目", () => {
  it("傳錯的 dept 會被科目的部門蓋掉", async () => {
    const { addEntry } = await import("./actions");
    const { seed } = await import("./seed");
    const r = addEntry(
      seed,
      { date: "2025-12-20", lineId: "b-xmas", dept: "d-pr", title: "測試", unitPrice: 10, qty: 1, unit: "個", direction: "expense", fundId: "f-school", handlerId: "p-fin", proof: "receipt" },
      "p-fin",
      "2025-12-20",
    );
    if ("error" in r) throw new Error(r.error);
    expect(r.state.entries.at(-1)!.dept).toBe("d-act");
  });
});

describe("handoverAll 不移交已報廢財物", () => {
  it("disposed 的財物留在原保管人名下，也不寫移交紀錄", async () => {
    const { handoverAll } = await import("./actions");
    const { seed } = await import("./seed");
    const from = seed.assets[0].custodianId;
    const state = {
      ...seed,
      assets: [
        ...seed.assets,
        { id: "as-junk", name: "壞掉的延長線", category: "器材", qty: 1, unit: "條", location: "辦公室", custodianId: from, status: "disposed" as const },
      ],
    };
    const to = seed.people.find((p) => p.id !== from && p.role === "officer")!.id;
    const r = handoverAll(state, { fromId: from, toId: to }, "p-fin", "2025-12-20");
    if ("error" in r) throw new Error(r.error);
    expect(r.state.assets.find((a) => a.id === "as-junk")!.custodianId).toBe(from);
    expect(r.state.custody.some((c) => c.target.id === "as-junk")).toBe(false);
  });
});

describe("財務本人代墊的核銷單由幹部撥款", () => {
  it("財務不能撥自己的單，幹部可以；一般單幹部不能撥", async () => {
    const { submitClaim, reviewClaim, disburseClaim } = await import("./actions");
    const { seed } = await import("./seed");
    const today = "2025-12-20";
    let s = seed;
    const r1 = submitClaim(s, { lineId: "b-misc", applicantId: "p-fin", spentAt: today, items: [{ title: "膠帶", unitPrice: 100, qty: 1, unit: "捲", proof: "receipt" }] } as never, "p-fin", today);
    if ("error" in r1) throw new Error(r1.error);
    s = r1.state;
    const cid = s.claims.at(-1)!.id;
    const r2 = reviewClaim(s, { claimId: cid, decision: "approve" } as never, "p-pres", today);
    if ("error" in r2) throw new Error(r2.error);
    s = r2.state;
    expect("error" in disburseClaim(s, { claimId: cid, payFundId: "f-cash" }, "p-fin", today)).toBe(true);
    const r3 = disburseClaim(s, { claimId: cid, payFundId: "f-cash" }, "p-pres", today);
    if ("error" in r3) throw new Error(r3.error);
    expect(r3.state.claims.find((c) => c.id === cid)!.status).toBe("disbursed");
    // 一般幹部的已核可單：幹部不能撥
    const approved = seed.claims.find((c) => c.status === "approved")!;
    expect("error" in disburseClaim(seed, { claimId: approved.id, payFundId: "f-school" }, "p-pres", today)).toBe(true);
  });
});

describe("期初設定", () => {
  const empty = { ...seed, departments: [], budget: [], funds: [], entries: [], claims: [], requests: [], assets: [], custody: [], transfers: [], amendments: [] };
  it("addDepartment：成功、重名／重編號／編號格式與非財務被擋", () => {
    const s = ok(addDepartment(empty, { name: " 秘書部 ", code: "11" }, "p-fin", TODAY));
    expect(s.departments).toMatchObject([{ name: "秘書部", code: "11" }]);
    expect(err(addDepartment(s, { name: "秘書部", code: "12" }, "p-fin", TODAY))).toMatch(/同名/);
    expect(err(addDepartment(s, { name: "公關部", code: "11" }, "p-fin", TODAY))).toMatch(/編號/);
    expect(err(addDepartment(s, { name: "公關部", code: "1" }, "p-fin", TODAY))).toMatch(/兩位數字/);
    expect(err(addDepartment(s, { name: "  ", code: "13" }, "p-fin", TODAY))).toBeTruthy();
    expect(err(addDepartment(s, { name: "公關部", code: "13" }, "p-m1", TODAY))).toMatch(/財務/);
  });
  it("setDepartmentCode：補舊部門編號、改編號，重複／格式／非財務被擋", () => {
    const legacy = { ...empty, departments: [{ id: "d-old", name: "會本部" }, { id: "d-x", name: "學權部", code: "12" }] };
    const s = ok(setDepartmentCode(legacy, { deptId: "d-old", code: " 11 " }, "p-fin", TODAY));
    expect(s.departments[0]).toEqual({ id: "d-old", name: "會本部", code: "11" });
    ok(setDepartmentCode(s, { deptId: "d-old", code: "11" }, "p-fin", TODAY)); // 存回原值不算重複
    expect(err(setDepartmentCode(s, { deptId: "d-old", code: "12" }, "p-fin", TODAY))).toMatch(/相同編號/);
    expect(err(setDepartmentCode(s, { deptId: "d-old", code: "abc" }, "p-fin", TODAY))).toMatch(/兩位數字/);
    expect(err(setDepartmentCode(s, { deptId: "ghost", code: "13" }, "p-fin", TODAY))).toMatch(/部門/);
    expect(err(setDepartmentCode(s, { deptId: "d-old", code: "13" }, "p-m1", TODAY))).toMatch(/財務/);
  });
  const withDept = ok(addDepartment(empty, { name: "數位部", code: "22" }, "p-fin", TODAY));
  const deptId = withDept.departments[0].id;
  const line = { dept: deptId, direction: "expense" as const, xiang: "12", mu: "1216", planned: 1500 };
  it("addBudgetLine：項／目從編號表帶出名稱與編號", () => {
    const s = ok(addBudgetLine(withDept, line, "p-fin", TODAY));
    expect(s.budget).toMatchObject([
      { termId: seed.term.id, dept: deptId, category: "事業費", item: "會務推動費用", subjectCode: "1216", planned: 1500 },
    ]);
    expect(lineLabel(s.budget[0], s.departments)).toBe("會務推動費用（221216）");
    const noMu = ok(addBudgetLine(withDept, { ...line, xiang: "13", mu: undefined }, "p-fin", TODAY));
    expect(noMu.budget[0]).toMatchObject({ category: "雜項購置", subjectCode: "13" });
    expect(noMu.budget[0].item).toBeUndefined();
    expect(lineLabel(noMu.budget[0], noMu.departments)).toBe("雜項購置（2213）");
  });
  it("addBudgetLine：重複／負數／找不到部門／項目不合被擋", () => {
    const s = ok(addBudgetLine(withDept, line, "p-fin", TODAY));
    expect(err(addBudgetLine(s, line, "p-fin", TODAY))).toMatch(/相同/);
    expect(err(addBudgetLine(withDept, { ...line, planned: -1 }, "p-fin", TODAY))).toMatch(/非負整數/);
    expect(err(addBudgetLine(withDept, { ...line, planned: 1.5 }, "p-fin", TODAY))).toBeTruthy();
    expect(err(addBudgetLine(withDept, { ...line, dept: "ghost" }, "p-fin", TODAY))).toMatch(/部門/);
    expect(err(addBudgetLine(withDept, { ...line, xiang: "99" }, "p-fin", TODAY))).toMatch(/項／目/);
    expect(err(addBudgetLine(withDept, { ...line, mu: "1110" }, "p-fin", TODAY))).toMatch(/項／目/); // 目不屬於這個項
    expect(err(addBudgetLine(withDept, { ...line, direction: "income", xiang: "12", mu: "1216" }, "p-fin", TODAY))).toMatch(/項／目/);
    expect(err(addBudgetLine(withDept, line, "p-pres", TODAY))).toMatch(/財務/);
  });
  it("addBudgetLine：同科目換學期、換部門、換收支方向可重複登記", () => {
    const s = ok(addBudgetLine(withDept, line, "p-fin", TODAY));
    const other = ok(addDepartment(s, { name: "公關部", code: "23" }, "p-fin", TODAY));
    ok(addBudgetLine(other, { ...line, dept: other.departments[1].id }, "p-fin", TODAY));
    ok(addBudgetLine({ ...s, term: { ...s.term, id: "115-1" } }, line, "p-fin", TODAY));
    const inc = ok(addBudgetLine(s, { ...line, direction: "income", xiang: "12", mu: undefined }, "p-fin", TODAY));
    ok(addBudgetLine(inc, { ...line, xiang: "12", mu: undefined }, "p-fin", TODAY));
  });
  it("lineLabel：舊資料（沒編號）只顯示名稱", () => {
    expect(lineLabel({ ...seed.budget[0] }, seed.departments)).toBe(seed.budget[0].item);
  });
  it("addFund：成功（含專款）、保管人／科目不存在被擋", () => {
    const withLine = ok(addBudgetLine(withDept, line, "p-fin", TODAY));
    const lineId = withLine.budget[0].id;
    const s = ok(addFund(withLine, { name: "現金袋", kind: "cash", custodianId: "p-m1" }, "p-fin", TODAY));
    expect(s.funds).toMatchObject([{ name: "現金袋", custodianId: "p-m1" }]);
    const g = ok(addFund(withLine, { name: "補助", kind: "grant", custodianId: "p-m1", restrictedTo: [lineId], deadline: "2026-12-31" }, "p-fin", TODAY));
    expect(g.funds[0]).toMatchObject({ restrictedTo: [lineId], deadline: "2026-12-31" });
    expect(err(addFund(withLine, { name: "x", kind: "cash", custodianId: "ghost" }, "p-fin", TODAY))).toMatch(/保管人/);
    expect(err(addFund(withLine, { name: "x", kind: "grant", custodianId: "p-m1", restrictedTo: ["nope"] }, "p-fin", TODAY))).toMatch(/專款/);
    expect(err(addFund(withLine, { name: "x", kind: "cash", custodianId: "p-m1" }, "p-m1", TODAY))).toMatch(/財務/);
  });
});

describe("ACTIONS 登錄表", () => {
  it("涵蓋所有 action", async () => {
    const { ACTIONS } = await import("./actions");
    expect(Object.keys(ACTIONS)).toHaveLength(16);
    expect(ACTIONS.addFund).toBe(addFund);
  });
});

describe("幹部權限", () => {
  it("幹部不能審自己的單", () => {
    const s = ok(submitRequest(seed, { lineId: "b-xmas", applicantId: "p-m1", amount: 800, purpose: "貼紙" }, "p-m1", TODAY));
    expect(err(reviewRequest(s, { requestId: s.requests.at(-1)!.id, decision: "approve" }, "p-m1", TODAY))).toMatch(/迴避/);
  });
  it("財務代墊的單：幹部能撥、財務本人不能撥", () => {
    let s = ok(submitClaim(seed, { lineId: "b-misc", applicantId: "p-fin", spentAt: TODAY, items: [{ title: "膠帶", unitPrice: 100, qty: 1, unit: "捲", proof: "receipt" }] }, "p-fin", TODAY));
    const claimId = s.claims.at(-1)!.id;
    s = ok(reviewClaim(s, { claimId, decision: "approve" }, "p-m1", TODAY));
    expect(err(disburseClaim(s, { claimId, payFundId: "f-cash" }, "p-fin", TODAY))).toMatch(/迴避/);
    ok(disburseClaim(s, { claimId, payFundId: "f-cash" }, "p-m2", TODAY));
  });
});
